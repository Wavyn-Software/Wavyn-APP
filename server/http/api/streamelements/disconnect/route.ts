// server/http/api/streamelements/disconnect/route.ts

import { type NextRequest, NextResponse } from "@/server/http/next";

import CommandClient from "@/server/commands/CommandClient";
import { CommandType } from "@/server/commands/CommandType";

import { Platform } from "@/shared/platform/Platform";

import StreamElementsJwtService from "@/server/modules/streamelements/services/StreamElementsJwtService";
import StreamElementsService from "@/server/modules/streamelements/services/StreamElementsService";
import StreamElementsUserService from "@/server/modules/streamelements/services/StreamElementsUserService";

export async function DELETE(request: NextRequest) {
    const { platform } = (await request.json()) as {
        platform?: Platform;
    };

    if (!platform || !Object.values(Platform).includes(platform)) {
        return NextResponse.json(
            {
                error: "Plataforma no válida."
            },
            {
                status: 400
            }
        );
    }

    StreamElementsJwtService.remove(platform);

    StreamElementsUserService.clear(platform);

    StreamElementsService.clearChannel(platform);

    await CommandClient.dispatch({
        type: CommandType.StreamElementsDisconnect,

        data: {
            platform
        }
    });

    return NextResponse.json({
        success: true
    });
}
