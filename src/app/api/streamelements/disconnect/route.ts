// src/app/api/streamelements/disconnect/route.ts

import { NextResponse } from "next/server";

import ApplicationStatusService from "@/server/services/ApplicationStatusService";

import StreamElementsJwtService from "@/server/services/StreamElementsJwtService";
import StreamElementsRealtimeService from "@/server/services/StreamElementsRealtimeService";
import StreamElementsService from "@/server/services/StreamElementsService";
import StreamElementsUserService from "@/server/services/StreamElementsUserService";

export async function DELETE() {
    console.log("[SE] Disconnect");

    StreamElementsRealtimeService.disconnect();

    StreamElementsJwtService.remove();

    StreamElementsUserService.clear();

    StreamElementsService.clearChannel();

    ApplicationStatusService.notifyChanged();

    return NextResponse.json({
        success: true
    });
}
