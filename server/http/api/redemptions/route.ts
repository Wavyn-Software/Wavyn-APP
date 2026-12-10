// server/http/api/redemptions/route.ts

import { type NextRequest, NextResponse } from "@/server/http/next";

import CommandClient from "@/server/commands/CommandClient";
import { CommandType } from "@/server/commands/CommandType";

import type { RedemptionAction } from "@/shared/models/Redemption";
import { Platform } from "@/shared/platform/Platform";

const PLATFORMS = new Set<string>([Platform.Twitch, Platform.Kick]);
const ACTIONS = new Set<string>(["complete", "reject"]);

/**
 * Completa o rechaza (devolviendo los puntos) un canje de recompensa, desde el feed de actividad o el Multi Chat.
 * Body: `{ platform, id, action: "complete" | "reject" }`.
 */
export async function POST(request: NextRequest) {
    let body: { platform?: unknown; id?: unknown; action?: unknown };

    try {
        body = await request.json();
    } catch {
        return NextResponse.json({ error: "El cuerpo de la petición no es JSON válido." }, { status: 400 });
    }

    const { platform, id, action } = body;

    if (typeof platform !== "string" || !PLATFORMS.has(platform) || typeof id !== "string" || !id.trim()) {
        return NextResponse.json({ error: "Canje no válido." }, { status: 400 });
    }

    if (typeof action !== "string" || !ACTIONS.has(action)) {
        return NextResponse.json({ error: "Acción no válida." }, { status: 400 });
    }

    try {
        await CommandClient.dispatch({
            type: CommandType.RedemptionResolve,
            data: { platform: platform as Platform, id, action: action as RedemptionAction }
        });

        return NextResponse.json({ success: true });
    } catch (error) {
        return NextResponse.json(
            { error: error instanceof Error ? error.message : "No se pudo actualizar el canje." },
            { status: 500 }
        );
    }
}
