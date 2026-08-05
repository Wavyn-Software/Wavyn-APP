// src/app/api/streamelements/connect/route.ts

import { type NextRequest, NextResponse } from "next/server";

import CommandClient from "@/server/commands/CommandClient";
import { CommandType } from "@/server/commands/CommandType";

import StreamElementsApi from "@/server/modules/streamelements/services/StreamElementsApi";
import StreamElementsJwtService from "@/server/modules/streamelements/services/StreamElementsJwtService";
import StreamElementsService from "@/server/modules/streamelements/services/StreamElementsService";
import StreamElementsUserService from "@/server/modules/streamelements/services/StreamElementsUserService";

export async function POST(request: NextRequest) {
    const { jwt } = (await request.json()) as {
        jwt?: string;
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

    try {
        const user = await StreamElementsApi.getCurrentUser(jwt);

        const channel = user.channels.find(channel => channel._id === user.primaryChannel) ?? user.channels[0];

        if (!channel) {
            throw new Error("El usuario no tiene ningún canal.");
        }

        // Persistimos la configuración.
        StreamElementsJwtService.set(jwt);

        StreamElementsUserService.save({
            id: channel._id,

            login: channel.username,

            displayName: channel.displayName,

            broadcasterType: channel.broadcasterType,

            profileImageUrl: channel.avatar
        });

        StreamElementsService.setChannel(channel._id);

        // Memoria + Broadcast
        await CommandClient.dispatch({
            type: CommandType.StreamElementsConnect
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
