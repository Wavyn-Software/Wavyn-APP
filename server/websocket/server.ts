import { WebSocketServer } from "ws";

import manager from "./manager";

const wss = new WebSocketServer({
    port: 5181
});

console.log("🚀 WebSocket iniciado");
console.log("ws://localhost:5181");

wss.on("connection", socket => {
    manager.add(socket);

    socket.on("message", message => {
        console.log(message.toString());

        manager.broadcast(JSON.parse(message.toString()));
    });
});
