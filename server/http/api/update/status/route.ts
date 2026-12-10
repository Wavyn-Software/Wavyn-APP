// server/http/api/update/status/route.ts

import { NextResponse } from "@/server/http/next";

import CommandClient from "@/server/commands/CommandClient";
import { CommandType } from "@/server/commands/CommandType";

export async function GET() {
    try {
        const result = await CommandClient.dispatch({ type: CommandType.ApplicationUpdateStatus });

        return NextResponse.json(result);
    } catch (error) {
        console.error("❌ Error obteniendo estado de actualización:", error);

        return NextResponse.json(
            {
                status: "error",
                progress: 0,
                downloaded: 0,
                total: 0,
                error: error instanceof Error ? error.message : String(error)
            },
            {
                status: 500
            }
        );
    }
}
