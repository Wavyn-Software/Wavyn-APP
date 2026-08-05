// src/app/api/twitch/callback/route.ts

import { cookies } from "next/headers";
import { type NextRequest, NextResponse } from "next/server";

import TwitchApi from "@/server/modules/twitch/services/TwitchApi";
import TwitchOAuthService from "@/server/modules/twitch/services/TwitchOAuthService";

export async function GET(request: NextRequest) {
    try {
        const searchParams = request.nextUrl.searchParams;

        await TwitchOAuthService.completeAuthentication({
            code: searchParams.get("code"),

            state: searchParams.get("state"),

            expectedState: (await cookies()).get("twitch_oauth_state")?.value
        });

        const user = await TwitchApi.getCurrentUser();

        TwitchOAuthService.saveUser(user);

        await TwitchOAuthService.synchronizeUser();

        return NextResponse.redirect(new URL("/dashboard", request.url));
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
