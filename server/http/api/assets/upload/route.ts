// server/http/api/assets/upload/route.ts
import AssetService from "@/server/modules/assets/services/AssetService";
import type AssetType from "@/shared/models/AssetType";
import { NextResponse } from "@/server/http/next";

export async function POST(request: Request) {
    const form = await request.formData();

    const file = form.get("file") as File | null;

    const type = form.get("type") as AssetType | null;

    if (!file || !type) {
        return NextResponse.json(
            {
                ok: false,
                error: "Falta el archivo o el tipo."
            },
            {
                status: 400
            }
        );
    }

    let id: string;

    try {
        id = await AssetService.upload(file, type);
    } catch (error) {
        console.error("[Assets] Error subiendo archivo:", error);

        return NextResponse.json(
            {
                ok: false,
                error: error instanceof Error ? error.message : "No se pudo subir el archivo."
            },
            {
                status: 500
            }
        );
    }

    return NextResponse.json({
        ok: true,

        id
    });
}
