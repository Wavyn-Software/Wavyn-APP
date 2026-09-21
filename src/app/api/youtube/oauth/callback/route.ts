// src/app/api/youtube/oauth/callback/route.ts

import { NextRequest, NextResponse } from "next/server";

import StreamElementsService from "@/server/modules/streamelements/services/StreamElementsService";
import ApplicationStatusService from "@/server/services/ApplicationStatusService";

import { Platform } from "@/shared/platform/Platform";

function successResponse() {
    return new NextResponse(
        `<!DOCTYPE html>
<html lang="es">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>YouTube conectado</title>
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
        <h1>YouTube conectado correctamente</h1>
        <p>Esta ventana se cerrará automáticamente.</p>
    </div>

    <script>
        window.setTimeout(() => {
            console.log("[YouTube OAuth] Enviando mensaje al opener:", window.opener);

            if (window.opener && !window.opener.closed) {
                window.opener.postMessage(
                    {
                        type: "youtube-oauth-success"
                    },
                    "http://localhost:5180"
                );

                console.log("[YouTube OAuth] Mensaje enviado");
            } else {
                console.warn("[YouTube OAuth] No existe window.opener");
            }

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
    const accessToken = request.nextUrl.searchParams.get("access_token");
    const refreshToken = request.nextUrl.searchParams.get("refresh_token");
    const expiryDate = request.nextUrl.searchParams.get("expiry_date");

    if (!accessToken || !refreshToken || !expiryDate) {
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
        StreamElementsService.setWidgetModerationAccessToken(Platform.YouTube, accessToken);

        StreamElementsService.setWidgetModerationRefreshToken(Platform.YouTube, refreshToken);

        StreamElementsService.setWidgetModerationExpiresAt(Platform.YouTube, expiresAt);

        ApplicationStatusService.notifyChanged();

        console.log("[YouTube OAuth] Tokens guardados correctamente");

        return successResponse();
    } catch (error) {
        console.error("[YouTube OAuth] Error guardando los tokens:", error);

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
        StreamElementsService.clearWidgetModerationAccessToken(Platform.YouTube);

        StreamElementsService.clearWidgetModerationRefreshToken(Platform.YouTube);

        StreamElementsService.clearWidgetModerationExpiresAt(Platform.YouTube);

        ApplicationStatusService.notifyChanged();

        console.log("[YouTube OAuth] Tokens eliminados correctamente");

        return NextResponse.json({
            status: "success"
        });
    } catch (error) {
        console.error("[YouTube OAuth] Error eliminando los tokens:", error);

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
