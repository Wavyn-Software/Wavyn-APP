// src/app/api/streamelements/disconnect/route.ts

import { NextResponse } from "next/server";

import ApplicationStatusService from "@/server/services/ApplicationStatusService";
import StreamElementsOAuthService from "@/server/services/StreamElementsOAuthService";

export async function POST() {
    StreamElementsOAuthService.disconnect();

    ApplicationStatusService.notifyChanged();

    return NextResponse.json({
        success: true
    });
}
