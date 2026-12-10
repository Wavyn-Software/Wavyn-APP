// server/http/api/assets/rename/[id]/route.ts

import { NextResponse } from "@/server/http/next";

import AssetService from "@/server/modules/assets/services/AssetService";

interface Params {
    params: Promise<{
        id: string;
    }>;
}

export async function PATCH(
    request: Request,

    { params }: Params
) {
    const { id } = await params;

    const body = (await request.json()) as {
        name?: string;
    };

    if (!body.name) {
        return NextResponse.json(
            {
                ok: false,

                error: "Missing name"
            },
            {
                status: 400
            }
        );
    }

    const renamed = AssetService.rename(
        id,

        body.name
    );

    if (!renamed) {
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
