// src/app/api/twitch/disconnect/route.ts

import { NextResponse } from "next/server";

import TwitchOAuthService from "@/server/services/TwitchOAuthService";
import ApplicationStatusService from "@/server/services/ApplicationStatusService";

export async function POST() {
    TwitchOAuthService.disconnect();

    ApplicationStatusService.notifyChanged();

    return NextResponse.json({
        success: true
    });
}
