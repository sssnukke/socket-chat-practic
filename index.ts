import express, { Application } from "express";
import {Server} from "http";
import { Server as IOServer } from "socket.io"
import * as http from "node:http";

class SocketServer {
    private app: Application
    private httpServer: Server
    private io: IOServer
    private readonly port: number

    constructor(port?: number) {
        this.port = port || Number(process.env.PORT)
        this.app = express()
        this.httpServer = http.createServer(this.app)
        this.io = new IOServer(this.httpServer)

        this.configureRouter()
        this.configureSocketEvents()
    }

    private configureRouter() {
        this.app.get('/', (req, res) => res.send('Welcome to the server'))
    }

    private configureSocketEvents() {
        this.io.on('connection', (socket) => {
            console.log(socket.id)
            socket.on('disconnect', () => {
                console.log(socket.id)
            })
        })
    }

    public start() {
        this.httpServer.listen(this.port, () => console.log(`Listening on port ${this.port}`))
    }
}

new SocketServer(3000).start()