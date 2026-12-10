// server/http/api/assets/delete/[id]/route.ts

import { NextResponse } from "@/server/http/next";

import AssetService from "@/server/modules/assets/services/AssetService";

interface Params {
    params: Promise<{
        id: string;
    }>;
}

export async function DELETE(request: Request, { params }: Params) {
    const { id } = await params;

    const removed = await AssetService.remove(id);

    if (!removed) {
        return NextResponse.json(
            {
                ok: false,
                error: "Asset not found"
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
