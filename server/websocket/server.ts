// server/websocket/server.ts

import { WebSocketServer } from "ws";

import { MessageType } from "@/shared/socket/MessageType";

import manager from "./manager";

import ApplicationHandler from "./handlers/ApplicationHandler";
import DashboardHandler from "./handlers/DashboardHandler";
import EventHandler from "./handlers/EventHandler";
import SchedulerHandler from "./handlers/SchedulerHandler";

const wss = new WebSocketServer({
    port: 5181
});

console.log("🚀 WebSocket iniciado");
console.log("ws://localhost:5181");

wss.on("connection", socket => {
    manager.add(socket);

    socket.on("message", message => {
        const event = JSON.parse(message.toString());

        // console.log("📩", event);

        switch (event.type) {
            // Dashboard
            case MessageType.DashboardFollow:
                DashboardHandler.follow(event.data.user);
                break;

            case MessageType.DashboardSubscribe:
                DashboardHandler.subscribe(event.data.user, event.data.months, event.data.tier);
                break;

            case MessageType.DashboardRaid:
                DashboardHandler.raid(event.data.user, event.data.viewers);
                break;

            case MessageType.DashboardDonation:
                DashboardHandler.donation(event.data.user, event.data.amount);
                break;

            case MessageType.DashboardCheer:
                DashboardHandler.cheer(event.data.user, event.data.bits);
                break;

            case MessageType.DashboardGiftedSubscription:
                DashboardHandler.giftedSubscription(event.data.user, event.data.count);
                break;

            case MessageType.DashboardPrimeSubscription:
                DashboardHandler.primeSubscription(event.data.user, event.data.months, event.data.tier);
                break;

            // Scheduler
            case MessageType.AlertSchedulerPause:
                SchedulerHandler.pause();
                break;

            case MessageType.AlertSchedulerResume:
                SchedulerHandler.resume();
                break;

            case MessageType.AlertSchedulerGetStatus:
                SchedulerHandler.getStatus(socket);
                break;

            // Application
            case MessageType.ApplicationGetStatus:
                ApplicationHandler.getStatus(socket);
                break;

            // Broadcast
            case MessageType.EventSettingsUpdated:
                EventHandler.settingsUpdated(event.data);
                break;
        }
    });
});
