// server/http/api/rewards/route.ts

import { type NextRequest, NextResponse } from "@/server/http/next";

import KickModerationService from "@/server/modules/kick/services/KickModerationService";
import TwitchModerationService, {
    isNotAffiliateError,
    NOT_AFFILIATE_MESSAGE
} from "@/server/modules/twitch/services/TwitchModerationService";

import { Platform } from "@/shared/platform/Platform";

/**
 * Recompensas del canal de la cuenta conectada (`?platform=twitch|kick`), para elegir a qué recompensa se aplica cada
 * variante de la alerta de puntos. `unavailable`: el canal no tiene puntos (Twitch, sin ser afiliado ni partner).
 */
export async function GET(request: NextRequest) {
    const platform = request.nextUrl.searchParams.get("platform");

    try {
        switch (platform) {
            case Platform.Twitch:
                return NextResponse.json({ rewards: await TwitchModerationService.listRewards() });

            case Platform.Kick:
                return NextResponse.json({ rewards: await KickModerationService.listRewards() });

            default:
                return NextResponse.json({ error: "Plataforma no válida." }, { status: 400 });
        }
    } catch (error) {
        // Canal de Twitch sin puntos (ni afiliado ni partner): no es un error, simplemente no hay recompensas.
        if (platform === Platform.Twitch && isNotAffiliateError(error)) {
            return NextResponse.json({ rewards: [], unavailable: NOT_AFFILIATE_MESSAGE });
        }

        return NextResponse.json(
            { error: error instanceof Error ? error.message : "No se pudieron cargar las recompensas." },
            { status: 502 }
        );
    }
}
