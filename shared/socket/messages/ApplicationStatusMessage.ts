// shared/socket/messages/ApplicationStatusMessage.ts

import type { ApplicationStatus } from "@/shared/models/ApplicationStatus";
import { MessageType } from "../MessageType";

export function createApplicationStatusMessage(status: ApplicationStatus) {
    return {
        type: MessageType.ApplicationStatus,
        data: status
    };
}
