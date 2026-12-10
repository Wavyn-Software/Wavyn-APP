// server/http/api/app-presence/route.ts

import { type NextRequest, NextResponse } from "@/server/http/next";

import OpenPagesService from "@/server/services/OpenPagesService";

export const dynamic = "force-dynamic";

const PAGE_ID_PATTERN = /^[\w-]{8,64}$/;

const NO_STORE = { "cache-control": "no-store" };

/**
 * Las páginas abiertas en el navegador dicen que están abiertas (y al cerrarse, con sendBeacon: el cuerpo llega como
 * text/plain). src/components/Layout/PagePresence.tsx
 */
export async function POST(request: NextRequest) {
    let body: { id?: unknown; closed?: unknown } = {};

    try {
        body = JSON.parse(await request.text()) as typeof body;
    } catch {
        // Se comprueba abajo.
    }

    if (typeof body.id !== "string" || !PAGE_ID_PATTERN.test(body.id)) {
        return NextResponse.json({ error: "Página no válida." }, { status: 400, headers: NO_STORE });
    }

    OpenPagesService.update(body.id, body.closed === true);

    return NextResponse.json({ ok: true }, { headers: NO_STORE });
}

/** Para el launcher al arrancar: si ya hay una página de la aplicación abierta, no abre otra ventana. */
export function GET() {
    return NextResponse.json({ openPages: OpenPagesService.count() }, { headers: NO_STORE });
}
