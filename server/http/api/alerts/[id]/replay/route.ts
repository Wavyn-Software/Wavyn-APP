// server/http/api/alerts/[id]/replay/route.ts

import { NextResponse } from "@/server/http/next";

import CommandClient from "@/server/commands/CommandClient";
import { CommandType } from "@/server/commands/CommandType";

interface Context {
    params: Promise<{
        id: string;
    }>;
}

/**
 * La acción la ejecuta el servidor de la aplicación, que es quien
 * avisa a los paneles y gestiona la cola de alertas.
 */
export async function POST(_request: Request, { params }: Context) {
    const { id } = await params;

    try {
        await CommandClient.dispatch({ type: CommandType.AlertReplay, data: { id } });
    } catch (error) {
        return NextResponse.json(
            {
                ok: false,
                error: error instanceof Error ? error.message : String(error)
            },
            {
                status: 404
            }
        );
    }

    return NextResponse.json({
        ok: true
    });
}
