// src/app/api/twitch/oauth/callback/route.ts

import { type NextRequest, NextResponse } from "next/server";

import StreamElementsService from "@/server/modules/streamelements/services/StreamElementsService";
import ApplicationStatusService from "@/server/services/ApplicationStatusService";

import { Platform } from "@/shared/platform/Platform";

import TwitchModerationService from "@/server/modules/twitch/services/TwitchModerationService";

function successResponse() {
    return new NextResponse(
        `<!DOCTYPE html>
<html lang="es">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Twitch conectado</title>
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

        .container {
            padding: 32px;
        }

        h1 {
            margin: 0 0 10px;
            font-size: 22px;
        }

        p {
            margin: 0;
            color: #aaa;
            font-size: 14px;
        }
    </style>
</head>
<body>
    <div class="container">
        <h1>Twitch conectado correctamente</h1>
        <p>Esta ventana se cerrará automáticamente.</p>
    </div>

    <script>
        window.setTimeout(() => {
            window.close();
        }, 3000);
    </script>
</body>
</html>`,
        {
            status: 200,
            headers: {
                "Content-Type": "text/html; charset=utf-8"
            }
        }
    );
}

export async function GET(request: NextRequest) {
    const clientId = request.nextUrl.searchParams.get("client_id");
    const accessToken = request.nextUrl.searchParams.get("access_token");
    const refreshToken = request.nextUrl.searchParams.get("refresh_token");
    const expiryDate = request.nextUrl.searchParams.get("expiry_date");

    if (!clientId || !accessToken || !refreshToken || !expiryDate) {
        return NextResponse.json(
            {
                error: "missing_tokens"
            },
            {
                status: 400
            }
        );
    }

    const expiresAt = Number(expiryDate);

    if (!Number.isFinite(expiresAt)) {
        return NextResponse.json(
            {
                error: "invalid_expiry_date"
            },
            {
                status: 400
            }
        );
    }

    try {
        StreamElementsService.setWidgetModerationClientId(Platform.Twitch, clientId);

        StreamElementsService.setWidgetModerationAccessToken(Platform.Twitch, accessToken);

        StreamElementsService.setWidgetModerationRefreshToken(Platform.Twitch, refreshToken);

        StreamElementsService.setWidgetModerationExpiresAt(Platform.Twitch, expiresAt);

        await TwitchModerationService.validateConnection();

        ApplicationStatusService.notifyChanged();

        console.log("[Twitch OAuth] Tokens guardados correctamente");

        return successResponse();
    } catch (error) {
        console.error("[Twitch OAuth] Error guardando los tokens:", error);

        return NextResponse.json(
            {
                error: "token_storage_failed"
            },
            {
                status: 500
            }
        );
    }
}

export async function DELETE() {
    try {
        StreamElementsService.clearWidgetModerationClientId(Platform.Twitch);

        StreamElementsService.clearWidgetModerationAccessToken(Platform.Twitch);

        StreamElementsService.clearWidgetModerationRefreshToken(Platform.Twitch);

        StreamElementsService.clearWidgetModerationExpiresAt(Platform.Twitch);

        TwitchModerationService.invalidateUser();

        ApplicationStatusService.notifyChanged();

        console.log("[Twitch OAuth] Tokens eliminados correctamente");

        return NextResponse.json({
            status: "success"
        });
    } catch (error) {
        console.error("[Twitch OAuth] Error eliminando los tokens:", error);

        return NextResponse.json(
            {
                error: "token_delete_failed"
            },
            {
                status: 500
            }
        );
    }
}
