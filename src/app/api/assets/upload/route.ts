// src/app/api/assets/upload/route.ts
import AssetService from "@/server/modules/assets/services/AssetService";
import type AssetType from "@/shared/models/AssetType";
import { NextResponse } from "next/server";

export async function POST(request: Request) {
    const form = await request.formData();

    const file = form.get("file") as File | null;

    const type = form.get("type") as AssetType | null;

    if (!file || !type) {
        return NextResponse.json(
            {
                ok: false
            },
            {
                status: 400
            }
        );
    }

    const id = await AssetService.upload(
        file,

        type
    );

    return NextResponse.json({
        ok: true,

        id
    });
}
