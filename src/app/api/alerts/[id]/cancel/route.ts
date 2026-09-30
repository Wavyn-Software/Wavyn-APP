// src/app/api/alerts/[id]/cancel/route.ts

import { NextResponse } from "next/server";

import AlertService from "@/server/modules/alerts/services/AlertService";

interface Context {
    params: Promise<{
        id: string;
    }>;
}

export async function POST(_request: Request, { params }: Context) {
    const { id } = await params;

    const cancelled = AlertService.cancel(id);

    if (!cancelled) {
        return NextResponse.json(
            {
                ok: false,
                error: "La alerta no existe o ya no está pendiente."
            },
            {
                status: 404
            }
        );
    }

    return NextResponse.json({
        ok: true
    });
}
