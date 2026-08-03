// src/app/api/twitch/disconnect/route.ts

import { type NextRequest, NextResponse } from "next/server";

import TwitchAuthService from "@/server/services/TwitchOAuthService";
import ApplicationHandler from "@/server/websocket/handlers/ApplicationHandler";

export async function GET(request: NextRequest) {
    TwitchAuthService.disconnect();

    ApplicationHandler.broadcastStatus();

    return NextResponse.redirect(new URL("/dashboard", request.url));
}
