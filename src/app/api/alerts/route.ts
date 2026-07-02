import { NextResponse } from "next/server";
import AlertRepository from "@/server/repositories/AlertRepository";

export async function GET() {
    return NextResponse.json({
        playing: AlertRepository.playing(),

        pending: AlertRepository.pending(),

        history: AlertRepository.history()
    });
}
