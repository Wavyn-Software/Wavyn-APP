// src/app/api/update/current/route.ts

import { NextResponse } from "next/server";

import packageJson from "../../../../../package.json";

/**
 * Versión que está ejecutándose. Mientras se instala una actualización la app está cerrada y no responde; cuando vuelve
 * a abrirse responde la nueva versión, y las páginas abiertas se recargan (src/app/update/page.tsx, SocketProvider).
 */
export function GET() {
    return NextResponse.json(
        {
            version: packageJson.version
        },
        {
            headers: {
                "cache-control": "no-store"
            }
        }
    );
}
