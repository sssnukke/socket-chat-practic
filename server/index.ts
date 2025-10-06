import express, { Application } from "express";
import {Server} from "http";
import { Server as IOServer } from "socket.io";
import * as http from "node:http";
import cors from 'cors';
const {PrismaClient} = require('@prisma/client')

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
        this.io.on('connection', (socket) => {
            console.log(`Подключился:${socket.id}\nСобытие: connection\nID: ${socket.id}`);

            socket.on('login', async (userId) => {
                const client = new PrismaClient()
                const existingUser = await client.user.findUnique({
                    where: { id: userId }
                });

                let user;

                if (!existingUser) {
                    console.log('Пользователь не найден');
                    user = await client.user.create({
                        data: {
                            userId: userId,
                            online: true,
                        }
                    })
                } else {
                    console.log('Пользователь найден')
                    user = await client.user.update({
                        data: {
                            online: true,
                        }
                    })
                }
                socket.broadcast.emit('login', `Отправка всем о том что ${user}`)
            })

            socket.on('logout', async (userId) => {
                console.log(`Попытка выхода пользователя: ${userId}`);

                const user = await this.prisma.user.update({
                    where: { id: userId },
                    data: {
                        online: false,
                    }
                });

                socket.broadcast.emit('user-logout', {
                    userId: user.id,
                    online: user.online,
                    message: `Пользователь ${user.id} вышел из системы`
                });

                socket.emit('logout-success', {
                    userId: user.id,
                    online: user.online,
                    message: 'Вы успешно вышли из системы'
                });

            });

            socket.emit('server-message', 'Привет, ты подключился!\nСобытие: server-message\nID: ${socket.id}')
            socket.on('client-message', (message) => {
                console.log(`${message}\nСобытие: client-message\nID: ${socket.id}`);
                socket.emit('server-message', `${message}\nСобытие: server-message\nID: ${socket.id}`);
                socket.broadcast.emit("server-message", `${message}\nСобытие: server-message\nID: ${socket.id}`);
            })
            socket.on('disconnect', () => {
                console.log(`Отключился:${socket.id}\nСобытие: disconnect\nID: ${socket.id}`);
            })
        })
    }

    public start() {
        this.httpServer.listen(this.port, () => console.log(`Listening on port ${this.port}`))
    }
}

new SocketServer(3000).start()