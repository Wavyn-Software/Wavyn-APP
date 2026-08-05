// src/app/api/streamelements/test/route.ts

import { type NextRequest, NextResponse } from "next/server";

import StreamElementsApi from "@/server/modules/streamelements/services/StreamElementsApi";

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
            return NextResponse.json(
                {
                    error: "El usuario no tiene ningún canal."
                },
                {
                    status: 400
                }
            );
        }

        return NextResponse.json({
            success: true,

            user: {
                id: channel._id,

                login: channel.username,

                displayName: channel.displayName,

                broadcasterType: channel.broadcasterType,

                profileImageUrl: channel.avatar
            }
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
