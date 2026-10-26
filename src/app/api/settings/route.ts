// src/app/api/settings/route.ts
import { NextResponse } from "next/server";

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
            // La preferencia ya está guardada; Electron la aplicará al iniciar si no está conectado.
            console.warn("[Settings] No se pudo sincronizar el inicio automático con Electron:", error);
        }
    }

    return NextResponse.json({
        ok: true
    });
}
