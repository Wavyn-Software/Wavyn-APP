// src/app/api/alerts/[id]/replay/route.ts

import { NextResponse } from "next/server";

import AlertService from "@/server/modules/alerts/services/AlertService";

interface Params {
    params: Promise<{
        id: string;
    }>;
}

export async function POST(
    request: Request,

    { params }: Params
) {
    const { id } = await params;

    const replayId = AlertService.replay(id);

    if (!replayId) {
        return NextResponse.json(
            {
                ok: false,

                error: "Alerta no encontrada"
            },

            {
                status: 404
            }
        );
    }

    return NextResponse.json({
        ok: true,

        id: replayId
    });
}
