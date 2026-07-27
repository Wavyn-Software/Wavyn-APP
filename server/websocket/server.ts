// server/websocket/server.ts

import { WebSocketServer } from "ws";

import manager from "./manager";

import AlertScheduler from "@/server/alerts/AlertScheduler";

import { MessageType } from "@/shared/socket/MessageType";

import EventBus from "@/server/events/ServerEventBus";
import ServerEventType from "../events/ServerEventType";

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
            case MessageType.DashboardFollow:
                EventBus.publish({
                    type: ServerEventType.Follow,
                    payload: {
                        user: event.data.user
                    }
                });
                break;

            case MessageType.DashboardSubscribe:
                EventBus.publish({
                    type: ServerEventType.Subscribe,
                    payload: {
                        user: event.data.user,
                        months: event.data.months,
                        tier: event.data.tier
                    }
                });
                break;

            case MessageType.DashboardRaid:
                EventBus.publish({
                    type: ServerEventType.Raid,
                    payload: {
                        user: event.data.user,
                        viewers: event.data.viewers
                    }
                });
                break;

            case MessageType.DashboardDonation:
                EventBus.publish({
                    type: ServerEventType.Donation,
                    payload: {
                        user: event.data.user,
                        amount: event.data.amount
                    }
                });
                break;

            case MessageType.DashboardCheer:
                EventBus.publish({
                    type: ServerEventType.Cheer,
                    payload: {
                        user: event.data.user,
                        bits: event.data.bits
                    }
                });
                break;

            case MessageType.DashboardGiftedSubscription:
                EventBus.publish({
                    type: ServerEventType.GiftedSubscription,

                    payload: {
                        user: event.data.user,
                        count: event.data.count
                    }
                });

                break;

            case MessageType.DashboardPrimeSubscription:
                EventBus.publish({
                    type: ServerEventType.PrimeSubscription,

                    payload: {
                        user: event.data.user,
                        months: event.data.months,
                        tier: event.data.tier
                    }
                });

                break;

            // Scheduler
            case MessageType.AlertSchedulerPause:
                AlertScheduler.pause();

                manager.broadcast({
                    type: MessageType.AlertSchedulerStatus,
                    data: {
                        paused: AlertScheduler.isPaused()
                    }
                });
                break;

            case MessageType.AlertSchedulerResume:
                AlertScheduler.resume();

                manager.broadcast({
                    type: MessageType.AlertSchedulerStatus,
                    data: {
                        paused: AlertScheduler.isPaused()
                    }
                });
                break;

            case MessageType.AlertSchedulerGetStatus:
                socket.send(
                    JSON.stringify({
                        type: MessageType.AlertSchedulerStatus,
                        data: {
                            paused: AlertScheduler.isPaused()
                        }
                    })
                );
                break;

            case MessageType.EventSettingsUpdated:
                manager.broadcast({
                    type: MessageType.EventSettingsUpdated,
                    data: event.data
                });

                break;
        }
    });
});
