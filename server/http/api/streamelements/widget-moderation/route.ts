// server/http/api/streamelements/widget-moderation/route.ts

import { NextResponse } from "@/server/http/next";

import StreamElementsService from "@/server/modules/streamelements/services/StreamElementsService";

import { Platform } from "@/shared/platform/Platform";

const VALID_PLATFORMS = new Set<Platform>([Platform.Twitch, Platform.Kick, Platform.YouTube]);

export async function POST(request: Request) {
    try {
        const body = await request.json();

        const platform = body.platform as Platform;
        const url = typeof body.url === "string" ? body.url.trim() : "";

        if (!VALID_PLATFORMS.has(platform)) {
            return NextResponse.json(
                {
                    error: "Plataforma no válida."
                },
                {
                    status: 400
                }
            );
        }

        if (url && !url.startsWith("https://")) {
            return NextResponse.json(
                {
                    error: "La URL debe utilizar HTTPS."
                },
                {
                    status: 400
                }
            );
        }

        if (url) {
            StreamElementsService.setWidgetModerationUrl(platform, url);
        } else {
            StreamElementsService.clearWidgetModerationUrl(platform);
        }

        return NextResponse.json({
            success: true,
            platform,
            url: url || null
        });
    } catch (error) {
        console.error("[StreamElements Widget Moderation] Error guardando URL:", error);

        return NextResponse.json(
            {
                error: "No se pudo guardar la URL."
            },
            {
                status: 500
            }
        );
    }
}

// server/http/api/streamelements/widget-moderation/route.ts

export async function DELETE(request: Request) {
    try {
        const body = await request.json();

        const platform = body.platform as Platform;

        if (!Object.values(Platform).includes(platform)) {
            return Response.json(
                {
                    error: "Plataforma no válida."
                },
                {
                    status: 400
                }
            );
        }

        StreamElementsService.clearWidgetModerationUrl(platform);

        return Response.json({
            success: true
        });
    } catch (exception) {
        console.error("[API] Error eliminando widget de moderación:", exception);

        return Response.json(
            {
                error: "No se pudo eliminar la URL del widget."
            },
            {
                status: 500
            }
        );
    }
}
