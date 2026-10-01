// src/app/api/update/version/route.ts

import { NextResponse } from "next/server";

const VERSION_URL = "https://bcknd.xtomanuel.dev/wavyn-app/version";

export async function GET() {
    try {
        const response = await fetch(VERSION_URL, {
            method: "GET",
            cache: "no-store"
        });

        if (!response.ok) {
            return NextResponse.json(
                {
                    error: `Backend respondió con HTTP ${response.status}`
                },
                {
                    status: response.status
                }
            );
        }

        const data = await response.json();

        if (!data?.version) {
            return NextResponse.json(
                {
                    error: "El backend no devolvió una versión válida."
                },
                {
                    status: 502
                }
            );
        }

        return NextResponse.json({
            version: data.version
        });
    } catch (error) {
        console.error("❌ Error obteniendo versión:", error);

        return NextResponse.json(
            {
                error: error instanceof Error ? error.message : String(error)
            },
            {
                status: 500
            }
        );
    }
}
