import { NextRequest, NextResponse } from "next/server";

export async function POST(request: NextRequest) {
    const body = await request.json();

    console.log("EVENTO RECIBIDO");
    console.log(body);

    return NextResponse.json({ ok: true });
}
