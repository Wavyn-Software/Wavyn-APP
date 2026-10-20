// src/app/api/twitch/moderation/route.ts

import { NextRequest, NextResponse } from "next/server";

import TwitchModerationService from "@/server/modules/twitch/services/TwitchModerationService";
import ChatHandler from "@/server/infrastructure/websocket/handlers/ChatHandler";
import type { AutoModMessage } from "@/shared/models/AutoModMessage";
import { Platform } from "@/shared/platform/Platform";

type ModerationAction = "deleteMessage" | "warn" | "timeout" | "ban" | "automod";

type ModerationRequest = {
    action?: ModerationAction;
    messageId?: string;
    userId?: string;
    duration?: number;
    reason?: string;
    decision?: "ALLOW" | "DENY";
    heldMessage?: AutoModMessage;
};

function badRequest(message: string) {
    return NextResponse.json({ success: false, error: message }, { status: 400 });
}

export async function POST(request: NextRequest) {
    let body: ModerationRequest;

    try {
        body = (await request.json()) as ModerationRequest;
    } catch {
        return badRequest("El cuerpo de la petición no es JSON válido.");
    }

    const { action, messageId, userId, duration, reason, decision, heldMessage } = body;

    try {
        switch (action) {
            case "deleteMessage": {
                if (!messageId?.trim()) {
                    return badRequest("El identificador del mensaje es obligatorio.");
                }

                await TwitchModerationService.deleteMessage(messageId);

                break;
            }

            case "timeout": {
                if (!userId?.trim()) {
                    return badRequest("El identificador del usuario es obligatorio.");
                }

                if (typeof duration !== "number" || !Number.isInteger(duration) || duration < 1 || duration > 1_209_600) {
                    return badRequest("La duración debe estar entre 1 segundo y 14 días.");
                }

                await TwitchModerationService.timeoutUser(userId, duration, reason);

                break;
            }

            case "ban": {
                if (!userId?.trim()) {
                    return badRequest("El identificador del usuario es obligatorio.");
                }

                await TwitchModerationService.banUser(userId, reason);

                break;
            }

            case "warn": {
                if (!userId?.trim()) {
                    return badRequest("El identificador del usuario es obligatorio.");
                }

                if (!reason?.trim()) {
                    return badRequest("Debes indicar el motivo de la advertencia.");
                }

                await TwitchModerationService.warnUser(userId, reason);

                break;
            }

            case "automod": {
                if (!messageId?.trim() || (decision !== "ALLOW" && decision !== "DENY")) {
                    return badRequest("El mensaje y la decisión de AutoMod son obligatorios.");
                }

                await TwitchModerationService.resolveHeldAutoModMessage(messageId, decision);
                if (decision === "ALLOW" && heldMessage?.id === messageId) {
                    ChatHandler.message({
                        id: heldMessage.id,
                        platform: Platform.Twitch,
                        user: heldMessage.user,
                        timestamp: heldMessage.heldAt,
                        fragments: [{ type: "text", text: heldMessage.message }]
                    });
                }
                break;
            }

            default:
                return badRequest("La acción de moderación no es válida.");
        }

        return NextResponse.json({
            success: true,
            action
        });
    } catch (error) {
        console.error("[Twitch Moderation API] Error:", error);

        return NextResponse.json(
            {
                success: false,
                error: error instanceof Error ? error.message : "No se pudo ejecutar la acción de moderación."
            },
            { status: 500 }
        );
    }
}
