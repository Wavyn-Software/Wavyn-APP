// server/http/platformCommandRoute.ts

import { type NextRequest, NextResponse } from "@/server/http/next";

import CommandClient from "@/server/commands/CommandClient";
import { CommandType } from "@/server/commands/CommandType";

import { Platform } from "@/shared/platform/Platform";

const PLATFORMS = new Set<string>(Object.values(Platform));

/**
 * Ruta POST de los botones de conexión del dashboard. Body: `{ platform? }`; sin plataforma, todas (tarjeta de la
 * aplicación).
 */
export default function platformCommandRoute(type: CommandType.PlatformReconnect | CommandType.PlatformCheck, errorMessage: string) {
    return async function POST(request: NextRequest) {
        const body = (await request.json().catch(() => null)) as { platform?: unknown } | null;
        const platform = body?.platform ?? undefined;

        if (platform !== undefined && (typeof platform !== "string" || !PLATFORMS.has(platform))) {
            return NextResponse.json({ error: "Plataforma no válida." }, { status: 400 });
        }

        try {
            await CommandClient.dispatch({ type, data: { platform: platform as Platform | undefined } });

            return NextResponse.json({ success: true });
        } catch (error) {
            return NextResponse.json({ error: error instanceof Error ? error.message : errorMessage }, { status: 500 });
        }
    };
}
