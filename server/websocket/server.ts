import { WebSocketServer } from "ws";

import manager from "./manager";

import { MessageType } from "@/shared/socket/MessageType";

import AlertService from "@/server/services/AlertService";

const wss = new WebSocketServer({
    port: 5181
});

console.log("🚀 WebSocket iniciado");
console.log("ws://localhost:5181");

wss.on("connection", socket => {
    manager.add(socket);

    socket.on("message", message => {
        const event = JSON.parse(message.toString());

        console.log("📩", event);

        switch (event.type) {
            case MessageType.DashboardFollow:
                AlertService.follow(event.data.user);
                break;
        }
    });
});
