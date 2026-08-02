// src/app/api/twitch/import/followers/route.ts

import { NextResponse } from "next/server";

import TwitchImporter from "@/server/services/TwitchImporter";

export async function POST() {
    try {
        const result = await TwitchImporter.importFollowers();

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
