// server/http/twitchErrorResponse.ts

import { NextResponse } from "@/server/http/next";

import { TwitchAuthError } from "@/server/modules/twitch/services/TwitchModerationService";

/**
 * Respuesta de error de las rutas de Twitch. Si la cuenta no está conectada
 * o el token ha caducado responde 401 y lo registra en una sola línea;
 * el resto de errores son inesperados (500, con la traza completa).
 */
export default function twitchErrorResponse(logPrefix: string, error: unknown, fallback: string) {
    if (error instanceof TwitchAuthError) {
        console.warn(`${logPrefix} ${error.message}`);

        return NextResponse.json({ success: false, error: error.message }, { status: error.status });
    }

    console.error(`${logPrefix} Error:`, error);

    return NextResponse.json({ success: false, error: error instanceof Error ? error.message : fallback }, { status: 500 });
}
