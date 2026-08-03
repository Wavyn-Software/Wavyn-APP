// src/app/api/twitch/disconnect/route.ts

import { type NextRequest, NextResponse } from "next/server";

import TwitchAuthService from "@/server/services/TwitchOAuthService";

export async function GET(request: NextRequest) {
    TwitchAuthService.disconnect();

    return NextResponse.redirect(new URL("/dashboard", request.url));
}
