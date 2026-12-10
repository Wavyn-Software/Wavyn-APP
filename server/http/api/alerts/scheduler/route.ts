// server/http/api/alerts/scheduler/route.ts

import { NextResponse } from "@/server/http/next";

import AlertScheduler from "@/server/modules/alerts/AlertScheduler";

export async function GET() {
    return NextResponse.json({
        paused: AlertScheduler.isPaused()
    });
}
