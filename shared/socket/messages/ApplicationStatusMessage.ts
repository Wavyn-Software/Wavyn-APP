// shared/socket/messages/ApplicationStatusMessage.ts

import type { ApplicationStatus } from "@/shared/models/ApplicationStatus";
import { MessageType } from "@/shared/socket/MessageType";

export function createApplicationStatusMessage(status: ApplicationStatus) {
    return {
        type: MessageType.ApplicationStatus,
        data: status
    };
}
