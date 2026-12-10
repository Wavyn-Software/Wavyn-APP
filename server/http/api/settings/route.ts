// server/http/api/settings/route.ts
import { NextResponse } from "@/server/http/next";

import SettingsRepository from "@/server/modules/settings/SettingsRepository";
import CommandClient from "@/server/commands/CommandClient";
import { CommandType } from "@/server/commands/CommandType";
import { SettingsKey } from "@/shared/settings/SettingsKey";

export async function GET() {
    return NextResponse.json(SettingsRepository.all());
}

export async function PUT(request: Request) {
    const body = await request.json();

    SettingsRepository.set(
        body.key,

        body.value
    );

    if (body.key === SettingsKey.AUTO_START) {
        try {
            await CommandClient.dispatch({
                type: CommandType.ApplicationSettingsUpdate,
                data: {
                    autoStart: body.value === "true"
                }
            });
        } catch (error) {
            // La preferencia ya está guardada; la aplicación de escritorio la aplicará al iniciar si no está conectada.
            console.warn("[Settings] No se pudo sincronizar el inicio automático con la aplicación de escritorio:", error);
        }
    }

    return NextResponse.json({
        ok: true
    });
}
