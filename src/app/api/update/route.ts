// src/app/api/update/route.ts

import net from "node:net";

import { NextResponse } from "next/server";

const COMMAND_HOST = "localhost";
const COMMAND_PORT = 5182;

function sendCommand(command: unknown): Promise<unknown> {
    return new Promise((resolve, reject) => {
        const client = net.createConnection(
            {
                host: COMMAND_HOST,
                port: COMMAND_PORT
            },
            () => {
                client.write(JSON.stringify(command));
            }
        );

        let response = "";

        client.setEncoding("utf8");

        client.on("data", data => {
            response += data;
        });

        client.on("end", () => {
            try {
                const result = JSON.parse(response);

                if (!result.success) {
                    reject(new Error(result.error ?? "El comando ha fallado."));

                    return;
                }

                resolve(result.result);
            } catch (error) {
                reject(error);
            }
        });

        client.on("error", error => {
            reject(error);
        });
    });
}

/**
 * Inicia la actualización.
 *
 * POST /api/update
 */
export async function POST() {
    try {
        const result = await sendCommand({
            type: "application.update"
        });

        return NextResponse.json(
            result ?? {
                status: "downloading",
                progress: 0,
                downloaded: 0,
                total: 0
            }
        );
    } catch (error) {
        console.error("❌ Error iniciando actualización:", error);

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

/**
 * Obtiene el progreso actual de la actualización.
 *
 * GET /api/update
 */
export async function GET() {
    try {
        const result = await sendCommand({
            type: "application.update.status"
        });

        return NextResponse.json(
            result ?? {
                status: "idle",
                progress: 0,
                downloaded: 0,
                total: 0
            }
        );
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
