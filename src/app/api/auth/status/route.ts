// src/app/api/auth/status/route.ts

import { type NextRequest, NextResponse } from "next/server";

import { Platform } from "@/shared/platform/Platform";

import StreamElementsRealtimeService from "@/server/modules/streamelements/services/StreamElementsRealtimeService";
import StreamElementsService from "@/server/modules/streamelements/services/StreamElementsService";
import StreamElementsUserService from "@/server/modules/streamelements/services/StreamElementsUserService";

export async function GET(request: NextRequest) {
    const platform = request.nextUrl.searchParams.get("platform") as Platform | null;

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

    return NextResponse.json({
        application: {
            version: process.env.npm_package_version,

            startedAt: process.uptime()
        },

        platform,

        streamElements: {
            connected: StreamElementsService.getChannel(platform) !== null,

            realtime: {
                connected: StreamElementsRealtimeService.isConnected(platform),

                authenticated: StreamElementsRealtimeService.isAuthenticated(platform)
            },

            user: StreamElementsUserService.get(platform),

            channel: StreamElementsService.getChannel(platform)
        }
    });
}
