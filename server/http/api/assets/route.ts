// server/http/api/assets/route.ts
import { NextResponse } from "@/server/http/next";

import AssetService from "@/server/modules/assets/services/AssetService";

export async function GET() {
    return NextResponse.json(AssetService.all());
}
