// server/infrastructure/websocket/ApplicationNotifier.ts

import type { ApplicationStatus } from "@/shared/models/ApplicationStatus";

import { createApplicationStatusMessage } from "@/shared/socket/messages/ApplicationStatusMessage";

import manager from "./manager";

class ApplicationNotifier {
    broadcast(status: ApplicationStatus) {
        manager.broadcast(createApplicationStatusMessage(status));
    }
}

export default new ApplicationNotifier();
