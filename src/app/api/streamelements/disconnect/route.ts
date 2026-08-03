// src/app/api/streamelements/disconnect/route.ts

import { NextResponse } from "next/server";

import CommandClient from "@/server/commands/CommandClient";
import { CommandType } from "@/server/commands/CommandType";

import StreamElementsJwtService from "@/server/services/StreamElementsJwtService";
import StreamElementsService from "@/server/services/StreamElementsService";
import StreamElementsUserService from "@/server/services/StreamElementsUserService";

export async function DELETE() {
    // Persistencia (Next)
    StreamElementsJwtService.remove();

    StreamElementsUserService.clear();

    StreamElementsService.clearChannel();

    // Memoria + Broadcast (Servidor WebSocket)
    await CommandClient.dispatch({
        type: CommandType.StreamElementsDisconnect
    });

    return NextResponse.json({
        success: true
    });
}
