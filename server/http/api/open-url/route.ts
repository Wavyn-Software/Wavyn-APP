// server/http/api/open-url/route.ts

import { execFile } from "node:child_process";
import { NextResponse } from "@/server/http/next";

function openUrl(url: string): Promise<void> {
    return new Promise((resolve, reject) => {
        const platform = process.platform;

        if (platform === "win32") {
            execFile("cmd", ["/c", "start", "", url], error => {
                if (error) {
                    reject(error);
                    return;
                }

                resolve();
            });

            return;
        }

        if (platform === "darwin") {
            execFile("open", [url], error => {
                if (error) {
                    reject(error);
                    return;
                }

                resolve();
            });

            return;
        }

        execFile("xdg-open", [url], error => {
            if (error) {
                reject(error);
                return;
            }

            resolve();
        });
    });
}

export async function POST(request: Request) {
    try {
        const body = (await request.json()) as {
            url?: string;
        };

        if (!body.url) {
            return NextResponse.json(
                {
                    ok: false,
                    error: "URL no proporcionada"
                },
                {
                    status: 400
                }
            );
        }

        let url: URL;

        try {
            url = new URL(body.url);
        } catch {
            return NextResponse.json(
                {
                    ok: false,
                    error: "URL no válida"
                },
                {
                    status: 400
                }
            );
        }

        if (url.protocol !== "http:" && url.protocol !== "https:") {
            return NextResponse.json(
                {
                    ok: false,
                    error: "Solo se permiten URLs HTTP y HTTPS"
                },
                {
                    status: 400
                }
            );
        }

        await openUrl(url.toString());

        return NextResponse.json({
            ok: true
        });
    } catch (error) {
        console.error("[OpenURL] Error:", error);

        return NextResponse.json(
            {
                ok: false,
                error: "No se pudo abrir la URL"
            },
            {
                status: 500
            }
        );
    }
}
