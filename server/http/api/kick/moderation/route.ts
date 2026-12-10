import { NextRequest, NextResponse } from "@/server/http/next";
import KickModerationService from "@/server/modules/kick/services/KickModerationService";

export async function POST(request: NextRequest) {
    const body = await request.json().catch(() => null) as { action?: string; messageId?: string; userId?: string; duration?: number; reason?: string } | null;
    if (!body) return NextResponse.json({ success: false, error: "Invalid JSON." }, { status: 400 });
    try {
        if (body.action === "deleteMessage" && body.messageId?.trim()) await KickModerationService.deleteMessage(body.messageId);
        else if (body.action === "ban" && body.userId?.trim()) await KickModerationService.suspendUser(body.userId, undefined, body.reason);
        else if (body.action === "timeout" && body.userId?.trim() && Number.isInteger(body.duration) && body.duration! > 0) await KickModerationService.suspendUser(body.userId, body.duration, body.reason);
        else return NextResponse.json({ success: false, error: "Invalid moderation action." }, { status: 400 });
        return NextResponse.json({ success: true, action: body.action });
    } catch (error) {
        return NextResponse.json({ success: false, error: error instanceof Error ? error.message : "Kick moderation failed." }, { status: 500 });
    }
}
