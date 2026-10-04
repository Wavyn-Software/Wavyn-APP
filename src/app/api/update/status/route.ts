// src/app/api/update/status/route.ts

import net from "node:net";

import { NextResponse } from "next/server";

const COMMAND_HOST = "127.0.0.1";
const COMMAND_PORT = 5182;

export async function GET() {
    try {
        const result = await sendCommand({
            type: "application.update.status"
        });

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

function sendCommand(command: unknown): Promise<unknown> {
    return new Promise((resolve, reject) => {
        const socket = net.createConnection(
            {
                host: COMMAND_HOST,
                port: COMMAND_PORT
            },
            () => {
                socket.write(JSON.stringify(command) + "\n");
            }
        );

        let response = "";

        socket.setEncoding("utf8");

        socket.on("data", data => {
            response += data;
        });

        socket.on("end", () => {
            try {
                const result = JSON.parse(response);

                if (!result.success) {
                    reject(new Error(result.error ?? "Error ejecutando el comando."));
                    return;
                }

                resolve(result.result);
            } catch (error) {
                reject(error);
            }
        });

        socket.on("error", error => {
            reject(error);
        });
    });
}
