// src/app/api/auth/status/route.ts

import { NextResponse } from "next/server";

import StreamElementsRealtimeService from "@/server/services/StreamElementsRealtimeService";
import StreamElementsService from "@/server/services/StreamElementsService";
import StreamElementsUserService from "@/server/services/StreamElementsUserService";
import TwitchOAuthService from "@/server/services/TwitchOAuthService";

export async function GET() {
    const twitchUser = TwitchOAuthService.getUser();

    return NextResponse.json({
        application: {
            version: process.env.npm_package_version,

            startedAt: process.uptime()
        },

        twitch: {
            connected: TwitchOAuthService.isAuthenticated(),

            user: twitchUser
        },

        streamElements: {
            connected: StreamElementsService.getChannel() !== null,

            realtime: {
                connected: StreamElementsRealtimeService.isConnected(),

                authenticated: StreamElementsRealtimeService.isAuthenticated()
            },

            user: StreamElementsUserService.get(),

            channel: StreamElementsService.getChannel()
        }
    });
}
