// src/app/api/twitch/callback/route.ts

import { cookies } from "next/headers";
import { type NextRequest, NextResponse } from "next/server";

import StreamElementsService from "@/server/services/StreamElementsService";
import TwitchApi from "@/server/services/TwitchApi";
import TwitchAuthService from "@/server/services/TwitchOAuthService";
import ApplicationHandler from "@/server/websocket/handlers/ApplicationHandler";

export async function GET(request: NextRequest) {
    const searchParams = request.nextUrl.searchParams;

    const code = searchParams.get("code");

    const state = searchParams.get("state");

    const storedState = (await cookies()).get("twitch_oauth_state")?.value;

    if (!code || !state || state !== storedState) {
        return NextResponse.json(
            {
                error: "Invalid OAuth state"
            },
            {
                status: 400
            }
        );
    }

    const token = await TwitchAuthService.exchangeCode(code);

    console.log(token);

    TwitchAuthService.saveToken(token);

    const user = await TwitchApi.getCurrentUser();

    TwitchAuthService.saveUser(user);

    await StreamElementsService.synchronizeUser();

    ApplicationHandler.broadcastStatus();

    return NextResponse.redirect(new URL("/dashboard", request.url));
}
