import { NextRequest, NextResponse } from "next/server";

export async function POST(request: NextRequest) {
    try {
        const event = await request.json();

        console.clear();
        console.log("===== EVENTO =====");
        console.log(event);

        return NextResponse.json({
            success: true
        });
    } catch {
        return NextResponse.json(
            {
                success: false
            },
            {
                status: 400
            }
        );
    }
}
