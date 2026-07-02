import { NextResponse } from "next/server";

import AssetService from "@/server/services/AssetService";

export async function GET() {
    return NextResponse.json(AssetService.all());
}
