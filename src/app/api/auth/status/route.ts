// src/app/api/auth/status/route.ts

import { NextResponse } from "next/server";

import StreamElementsService from "@/server/services/StreamElementsService";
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

            channel: StreamElementsService.getChannel(),

            username: StreamElementsService.getUsername(),

            displayName: StreamElementsService.getDisplayName()
        }
    });
}
