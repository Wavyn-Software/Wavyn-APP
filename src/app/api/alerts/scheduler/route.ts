// src/app/api/alerts/scheduler/route.ts

import { NextResponse } from "next/server";

import AlertScheduler from "@/server/modules/alerts/AlertScheduler";

export async function GET() {
    return NextResponse.json({
        paused: AlertScheduler.isPaused()
    });
}
