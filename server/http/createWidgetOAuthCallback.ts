// server/http/createWidgetOAuthCallback.ts

import { type NextRequest, NextResponse } from "@/server/http/next";

import OAuthDisconnectService from "@/server/modules/oauth/services/OAuthDisconnectService";
import StreamElementsService from "@/server/modules/streamelements/services/StreamElementsService";
import CommandClient from "@/server/commands/CommandClient";
import { CommandType } from "@/server/commands/CommandType";

import type { Platform } from "@/shared/platform/Platform";

interface WidgetOAuthOptions {
    platform: Platform;
    /** Nombre visible de la plataforma. */
    label: string;
    /** La plataforma devuelve y necesita un client_id. */
    usesClientId?: boolean;
    /**
     * Comprueba los tokens antes de guardarlos (p. ej. que tengan todos los permisos). Devuelve el motivo para rechazar la
     * conexión, o null si son válidos.
     */
    validateTokens?: (accessToken: string) => Promise<string | null>;
    /** Se ejecuta después de guardar los tokens (p. ej. para validarlos). */
    onConnected?: () => Promise<unknown> | unknown;
    /** Se ejecuta después de borrar los tokens. */
    onDisconnected?: () => void;
}

function successPage(label: string) {
    return new NextResponse(
        `<!DOCTYPE html>
<html lang="es">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>${label} conectado</title>
    <style>
        body {
            margin: 0;
            min-height: 100vh;
            display: flex;
            align-items: center;
            justify-content: center;
            background: #111;
            color: #fff;
            font-family: Arial, sans-serif;
            text-align: center;
        }

        .container { padding: 32px; }
        h1 { margin: 0 0 10px; font-size: 22px; }
        p { margin: 0; color: #aaa; font-size: 14px; }
    </style>
</head>
<body>
    <div class="container">
        <h1>${label} conectado correctamente</h1>
        <p>Esta ventana se cerrará automáticamente.</p>
    </div>

    <script>
        window.setTimeout(() => window.close(), 3000);
    </script>
</body>
</html>`,
        { status: 200, headers: { "Content-Type": "text/html; charset=utf-8" } }
    );
}

function escapeHtml(text: string) {
    return text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

/** Ventana del login cuando la conexión se rechaza (p. ej. faltan permisos): se queda abierta para leer el motivo. */
function rejectedPage(label: string, reason: string) {
    return new NextResponse(
        `<!DOCTYPE html>
<html lang="es">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>${label} no se ha conectado</title>
    <style>
        body {
            margin: 0;
            min-height: 100vh;
            display: flex;
            align-items: center;
            justify-content: center;
            background: #111;
            color: #fff;
            font-family: Arial, sans-serif;
            text-align: center;
        }

        .container { max-width: 520px; padding: 32px; }
        h1 { margin: 0 0 12px; color: #f05b6a; font-size: 22px; }
        p { margin: 0; color: #bbb; font-size: 14px; line-height: 1.5; }
    </style>
</head>
<body>
    <div class="container">
        <h1>${label} no se ha conectado</h1>
        <p>${escapeHtml(reason)}</p>
    </div>
</body>
</html>`,
        { status: 200, headers: { "Content-Type": "text/html; charset=utf-8" } }
    );
}

function errorResponse(error: string, status: number) {
    return NextResponse.json({ error }, { status });
}

/**
 * Crea los handlers GET (guardar tokens tras el OAuth) y DELETE
 * (desconectar) del widget de moderación de una plataforma.
 */
/**
 * Pide al servidor de la aplicación que envíe el estado actualizado a los
 * paneles (el estado real: servicios iniciados, conexión en tiempo real...)
 * por el CommandServer, como hacen todas las rutas de la API.
 */
async function refreshApplicationStatus(platform: Platform) {
    try {
        await CommandClient.dispatch({ type: CommandType.ApplicationStatusRefresh });
    } catch (error) {
        console.error("[OAuth] No se pudo actualizar el estado de la aplicación:", error);
    }

    // Canjes, avisos del chat... de la cuenta nueva (o ninguna, al desconectar).
    try {
        await CommandClient.dispatch({ type: CommandType.PlatformAccountChanged, data: { platform } });
    } catch (error) {
        console.error("[OAuth] No se pudieron reiniciar los eventos de la cuenta:", error);
    }
}

export default function createWidgetOAuthCallback({
    platform,
    label,
    usesClientId = false,
    validateTokens,
    onConnected,
    onDisconnected
}: WidgetOAuthOptions) {
    const logPrefix = `[${label} OAuth]`;

    async function GET(request: NextRequest) {
        const params = request.nextUrl.searchParams;

        const clientId = params.get("client_id");
        const accessToken = params.get("access_token");
        const refreshToken = params.get("refresh_token");
        const expiryDate = params.get("expiry_date");

        if ((usesClientId && !clientId) || !accessToken || !refreshToken || !expiryDate) {
            return errorResponse("missing_tokens", 400);
        }

        const expiresAt = Number(expiryDate);

        if (!Number.isFinite(expiresAt)) {
            return errorResponse("invalid_expiry_date", 400);
        }

        // Sin todos los permisos no se conecta: se avisa en la ventana del login y con un toast en los paneles.
        if (validateTokens) {
            let rejection: string | null;

            try {
                rejection = await validateTokens(accessToken);
            } catch (error) {
                console.error(`${logPrefix} No se pudieron comprobar los permisos:`, error);
                rejection = `No se ha podido comprobar la cuenta de ${label}. Inténtalo de nuevo en unos minutos.`;
            }

            if (rejection) {
                await OAuthDisconnectService.rejectConnection(platform, rejection);

                return rejectedPage(label, rejection);
            }
        }

        try {
            if (usesClientId && clientId) {
                StreamElementsService.setWidgetModerationClientId(platform, clientId);
            }

            StreamElementsService.setWidgetModerationAccessToken(platform, accessToken);
            StreamElementsService.setWidgetModerationRefreshToken(platform, refreshToken);
            StreamElementsService.setWidgetModerationExpiresAt(platform, expiresAt);

            await onConnected?.();

            await refreshApplicationStatus(platform);

            console.log(`${logPrefix} Tokens guardados correctamente`);

            return successPage(label);
        } catch (error) {
            console.error(`${logPrefix} Error guardando los tokens:`, error);

            return errorResponse("token_storage_failed", 500);
        }
    }

    async function DELETE() {
        try {
            OAuthDisconnectService.clearTokens(platform);

            onDisconnected?.();

            await refreshApplicationStatus(platform);

            console.log(`${logPrefix} Tokens eliminados correctamente`);

            return NextResponse.json({ status: "success" });
        } catch (error) {
            console.error(`${logPrefix} Error eliminando los tokens:`, error);

            return errorResponse("token_delete_failed", 500);
        }
    }

    return { GET, DELETE };
}
