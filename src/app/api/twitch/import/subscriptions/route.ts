// src/app/api/twitch/import/subscriptions/route.ts
import { NextResponse } from "next/server";

import TwitchImporter from "@/server/modules/twitch/services/TwitchImporter";

export async function POST() {
    try {
        const result = await TwitchImporter.importSubscriptions();

        return NextResponse.json(result);
    } catch (error) {
        return NextResponse.json(
            {
                error: error instanceof Error ? error.message : "Unknown error"
            },
            {
                status: 500
            }
        );
    }
}
