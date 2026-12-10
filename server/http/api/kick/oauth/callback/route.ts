// server/http/api/kick/oauth/callback/route.ts

import createWidgetOAuthCallback from "@/server/http/createWidgetOAuthCallback";
import {
    getMissingKickScopes,
    missingScopesLog,
    missingScopesMessage
} from "@/server/modules/kick/services/KickModerationService";

import { Platform } from "@/shared/platform/Platform";

/**
 * Kick deja desmarcar datos a compartir al iniciar sesión (y descarta los permisos que la app no tiene activados): sin
 * todos los permisos, la cuenta no se conecta.
 */
async function validateTokens(accessToken: string) {
    const missing = await getMissingKickScopes(accessToken);

    if (!missing.length) return null;

    console.warn(`[Kick OAuth] ${missingScopesLog(missing)}`);

    return missingScopesMessage(missing);
}

const route = createWidgetOAuthCallback({ platform: Platform.Kick, label: "Kick", usesClientId: true, validateTokens });

export const GET = route.GET;
export const DELETE = route.DELETE;
