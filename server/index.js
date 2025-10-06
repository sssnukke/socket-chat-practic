"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
var express_1 = require("express");
var socket_io_1 = require("socket.io");
var http = require("node:http");
var cors_1 = require("cors");
var SocketServer = /** @class */ (function () {
    function SocketServer(port) {
        this.port = port || Number(process.env.PORT);
        this.app = (0, express_1.default)();
        this.httpServer = http.createServer(this.app);
        this.io = new socket_io_1.Server(this.httpServer, {
            cors: {
                origin: '*',
                methods: ['GET', 'POST'],
            }
        });
        this.app.use((0, cors_1.default)());
        this.configureRouter();
        this.configureSocketEvents();
    }
    SocketServer.prototype.configureRouter = function () {
        this.app.get('/', function (req, res) { return res.send('Welcome to the server'); });
    };
    SocketServer.prototype.configureSocketEvents = function () {
        this.io.on('connection', function (socket) {
            console.log(socket.id);
            socket.on('disconnect', function () {
                console.log(socket.id);
            });
        });
    };
    SocketServer.prototype.start = function () {
        var _this = this;
        this.httpServer.listen(this.port, function () { return console.log("Listening on port ".concat(_this.port)); });
    };
    return SocketServer;
}());
new SocketServer(3000).start();
