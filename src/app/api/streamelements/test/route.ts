// src/app/api/streamelements/test/route.ts

import { type NextRequest, NextResponse } from "next/server";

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
        const { channel } = await StreamElementsApi.testConnection(platform, jwt);

        return NextResponse.json({
            success: true,

            user: {
                id: channel._id,
                login: channel.username,
                displayName: channel.displayName,
                profileImageUrl: channel.avatar
            }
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
