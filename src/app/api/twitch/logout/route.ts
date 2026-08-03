// src/app/api/twitch/disconnect/route.ts

import { NextResponse } from "next/server";

import TwitchOAuthService from "@/server/services/TwitchOAuthService";

export async function POST() {
    TwitchOAuthService.disconnect();

    return NextResponse.json({
        success: true
    });
}
