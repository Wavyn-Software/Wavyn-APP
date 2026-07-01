import AlertPlayer from "./AlertPlayer";

import AlertRepository from "@/server/repositories/AlertRepository";
import manager from "@/server/websocket/manager";

import { MessageType } from "@/shared/socket/MessageType";

export default class AlertEngine {
    static async play(id: string) {
        const alert = AlertRepository.get(id);

        if (!alert) return;

        AlertRepository.setPlaying(id);

        manager.broadcast({
            type: MessageType.AlertShow,
            data: alert
        });

        // De momento duración fija
        await AlertPlayer.wait(5000);

        AlertRepository.setCompleted(id);

        manager.broadcast({
            type: MessageType.AlertEnd,
            data: {
                id
            }
        });
    }
}
