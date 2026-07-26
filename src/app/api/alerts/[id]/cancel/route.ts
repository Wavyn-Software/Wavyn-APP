// src/app/api/alerts/[id]/cancel/route.ts

import { NextResponse } from "next/server";

import AlertRepository from "@/server/repositories/AlertRepository";

interface Params {
    params: Promise<{
        id: string;
    }>;
}

export async function POST(request: Request, { params }: Params) {
    const { id } = await params;

    const alert = AlertRepository.get(id);

    if (!alert) {
        return NextResponse.json(
            {
                ok: false,
                error: "Alert not found"
            },
            {
                status: 404
            }
        );
    }

    AlertRepository.cancel(id);

    return NextResponse.json({
        ok: true
    });
}
