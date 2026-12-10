// server/http/api/changelog/[version]/route.ts

import { NextResponse } from "@/server/http/next";
import BackendConfig from "@/config/backend";

type RouteContext = {
    params: Promise<{
        version: string;
    }>;
};

export async function GET(_request: Request, { params }: RouteContext) {
    try {
        const { version } = await params;

        if (!version) {
            return NextResponse.json(
                {
                    error: "missing_version"
                },
                {
                    status: 400
                }
            );
        }

        const response = await fetch(`${BackendConfig.changelog}/${encodeURIComponent(version)}`, {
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
