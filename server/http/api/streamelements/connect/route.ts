// server/http/api/streamelements/connect/route.ts

import { type NextRequest, NextResponse } from "@/server/http/next";

import CommandClient from "@/server/commands/CommandClient";
import { CommandType } from "@/server/commands/CommandType";

import { Platform } from "@/shared/platform/Platform";

import StreamElementsApi from "@/server/modules/streamelements/services/StreamElementsApi";
import StreamElementsJwtService from "@/server/modules/streamelements/services/StreamElementsJwtService";
import StreamElementsService from "@/server/modules/streamelements/services/StreamElementsService";
import StreamElementsUserService from "@/server/modules/streamelements/services/StreamElementsUserService";

export async function POST(request: NextRequest) {
    const { jwt, platform, channelId } = (await request.json()) as {
        jwt?: string;
        platform?: Platform;
        channelId?: string;
    };

    if (!jwt) {
        return NextResponse.json(
            {
                error: "JWT requerido."
            },
            {
                status: 400
            }
        );
    }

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

    if (!channelId) {
        return NextResponse.json(
            {
                error: "Canal requerido."
            },
            {
                status: 400
            }
        );
    }

    try {
        const { channels } = await StreamElementsApi.testConnection(platform, jwt);

        const channel = channels.find(channel => channel._id === channelId);

        if (!channel) {
            throw new Error("El canal seleccionado no pertenece a esta plataforma.");
        }

        StreamElementsJwtService.set(platform, jwt);

        StreamElementsUserService.save(platform, {
            id: channel._id,
            login: channel.username,
            displayName: channel.displayName,
            broadcasterType: channel.broadcasterType,
            profileImageUrl: channel.avatar
        });

        StreamElementsService.setChannel(platform, channel._id);

        await CommandClient.dispatch({
            type: CommandType.StreamElementsConnect,

            data: {
                platform
            }
        });

        return NextResponse.json({
            success: true
        });
    } catch (error) {
        return NextResponse.json(
            {
                error: error instanceof Error ? error.message : String(error)
            },
            {
                status: 400
            }
        );
    }
}
