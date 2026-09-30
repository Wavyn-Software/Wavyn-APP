// src/app/api/settings/route.ts
import { NextResponse } from "next/server";

import SettingsService from "@/server/services/SettingsService";

export async function GET() {
    return NextResponse.json(SettingsService.getAll());
}

export async function PUT(request: Request) {
    const body = await request.json();

    SettingsService.update(
        body.key,

        body.value
    );

    return NextResponse.json({
        ok: true
    });
}
