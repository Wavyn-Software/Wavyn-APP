// src/app/api/changelog/[version]/route.ts

import { NextResponse } from "next/server";

const CHANGELOG_URL = "https://bcknd.xtomanuel.dev/wavyn-app/changelog";

export async function GET() {
    try {
        const response = await fetch(CHANGELOG_URL, {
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

        const changelogData = await response.json();

        if (!changelogData) {
            return NextResponse.json(
                {
                    error: "El backend no devolvió un changelog válido."
                },
                {
                    status: 502
                }
            );
        }

        return NextResponse.json(changelogData);
    } catch (error) {
        console.error("❌ Error obteniendo versión del changelog:", error);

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
