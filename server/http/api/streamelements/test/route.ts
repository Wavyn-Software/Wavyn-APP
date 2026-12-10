// server/http/api/streamelements/test/route.ts

import { type NextRequest, NextResponse } from "@/server/http/next";

import { Platform } from "@/shared/platform/Platform";

import StreamElementsApi from "@/server/modules/streamelements/services/StreamElementsApi";

export async function POST(request: NextRequest) {
    const { jwt, platform } = (await request.json()) as {
        jwt?: string;
        platform?: Platform;
    };

    if (!jwt) {
        return NextResponse.json(
            {
                error: "JWT requerido."
            },
            {
                status: 400
            }
        );
    }

    if (!platform || !Object.values(Platform).includes(platform)) {
        return NextResponse.json(
            {
                error: "Plataforma no válida."
            },
            {
                status: 400
            }
        );
    }

    try {
        const { channels } = await StreamElementsApi.testConnection(platform, jwt);

        return NextResponse.json({
            success: true,

            channels
        });
    } catch (error) {
        return NextResponse.json(
            {
                error: error instanceof Error ? error.message : String(error)
            },
            {
                status: 400
            }
        );
    }
}
