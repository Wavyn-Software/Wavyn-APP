// src/app/api/twitch/callback/route.ts

import { cookies } from "next/headers";
import { type NextRequest, NextResponse } from "next/server";

import StreamElementsService from "@/server/services/StreamElementsService";
import TwitchApi from "@/server/services/TwitchApi";
import TwitchOAuthService from "@/server/services/TwitchOAuthService";
import ApplicationStatusService from "@/server/services/ApplicationStatusService";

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

    const token = await TwitchOAuthService.exchangeCode(code);

    console.log(token);

    TwitchOAuthService.saveToken(token);

    const user = await TwitchApi.getCurrentUser();

    TwitchOAuthService.saveUser(user);

    await StreamElementsService.synchronizeUser();

    ApplicationStatusService.notifyChanged();

    return NextResponse.redirect(new URL("/dashboard", request.url));
}
