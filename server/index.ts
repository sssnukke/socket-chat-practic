import express, { Application } from "express";
import {Server} from "http";
import { Server as IOServer } from "socket.io";
import * as http from "node:http";
import cors from 'cors';
import { PrismaClient } from "@prisma/client";

class SocketServer {
    private app: Application
    private httpServer: Server
    private io: IOServer
    private readonly port: number
    private prisma: PrismaClient

    constructor(port?: number) {
        this.port = port || Number(process.env.PORT)
        this.app = express()
        this.httpServer = http.createServer(this.app)
        this.io = new IOServer(this.httpServer, {
            cors: {
                origin: '*',
                methods: ['GET', 'POST'],
            }
        })
        this.prisma = new PrismaClient()
        this.app.use(cors())

        this.configureRouter()
        this.configureSocketEvents()
    }

    private configureRouter() {
        this.app.get('/', (req, res) => res.send('Welcome to the server'))
    }

    private configureSocketEvents() {
        this.io.on("connection", (socket) => {
            console.log(`Подключился: ${socket.id}`);

            socket.on("joinRoom", async ({ userName, roomName }) => {
                if (!roomName || !userName) return;

                let room = await this.prisma.room.findUnique({ where: { name: roomName } });
                if (!room) {
                    room = await this.prisma.room.create({ data: { name: roomName } });
                }

                await this.prisma.user.create({
                    data: { socketId: socket.id, name: userName, roomId: room.id },
                });

                socket.join(roomName);
                console.log(`${userName} вошёл в комнату ${roomName}`);

                this.io.to(roomName).emit("roomMessage", `${userName} присоединился к комнате`);

                const users = await this.prisma.user.findMany({ where: { roomId: room.id } });
                console.log(`В комнате "${roomName}" сейчас ${users.length} пользователей`);
            });

            socket.on("roomMessage", async ({ roomName, userName, message }) => {
                console.log(`[${roomName}] ${userName}: ${message}`);
                this.io.to(roomName).emit("roomMessage", `${userName}: ${message}`);
            });

            socket.on("leaveRoom", async ({ userName, roomName }) => {
                console.log(`${userName} покинул комнату ${roomName}`);
                socket.leave(roomName);

                const user = await this.prisma.user.findFirst({ where: { socketId: socket.id } });
                if (user) await this.prisma.user.delete({ where: { id: user.id } });

                const room = await this.prisma.room.findUnique({
                    where: { name: roomName },
                    include: { users: true },
                });

                if (room && room.users.length === 0) {
                    await this.prisma.room.delete({ where: { id: room.id } });
                    console.log(`Комната "${roomName}" удалена (пустая)`);
                } else {
                    this.io.to(roomName).emit("roomMessage", `${userName} покинул комнату`);
                }
            });

            socket.on("disconnect", async () => {
                const user = await this.prisma.user.findFirst({ where: { socketId: socket.id } });
                if (!user) return;

                const room = await this.prisma.room.findUnique({
                    where: { id: user.roomId! },
                    include: { users: true },
                });

                await this.prisma.user.delete({ where: { id: user.id } });
                console.log(`${user.name} отключился (${socket.id})`);

                if (room) {
                    this.io.to(room.name).emit("roomMessage", `${user.name} отключился`);

                    const remaining = await this.prisma.user.findMany({ where: { roomId: room.id } });
                    if (remaining.length === 0) {
                        await this.prisma.room.delete({ where: { id: room.id } });
                        console.log(`Комната "${room.name}" удалена`);
                    }
                }
            });
        });
    }

    public start() {
        this.httpServer.listen(this.port, () => console.log(`Listening on port ${this.port}`))
    }
}

new SocketServer(3000).start()