// server/http/api/assets/[type]/[file]/route.ts

import fs from "node:fs/promises";
import path from "node:path";

import { NextResponse } from "@/server/http/next";

import AssetStorage from "@/server/modules/assets/AssetStorage";

import AssetType from "@/shared/models/AssetType";

interface Params {
    params: Promise<{
        type: string;
        file: string;
    }>;
}

export async function GET(
    request: Request,

    { params }: Params
) {
    const { type, file } = await params;

    if (!Object.values(AssetType).includes(type as AssetType)) {
        return NextResponse.json({ error: "Invalid asset type" }, { status: 400 });
    }

    // Solo un archivo de la carpeta: nunca una ruta que salga de ella
    if (!file || file !== path.basename(file) || file === "." || file === "..") {
        return NextResponse.json({ error: "Not found" }, { status: 404 });
    }

    const assetType = type as AssetType;

    const filepath = path.join(AssetStorage.directory(assetType), file);

    try {
        const buffer = await fs.readFile(filepath);

        return new NextResponse(buffer);
    } catch (error) {
        console.error(error);

        return NextResponse.json(
            {
                error: "Not found"
            },
            {
                status: 404
            }
        );
    }
}
