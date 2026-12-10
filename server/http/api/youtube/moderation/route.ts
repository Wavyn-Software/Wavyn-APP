import { NextRequest, NextResponse } from "@/server/http/next";

import YouTubeChatDeletionService from "@/server/modules/youtube/services/YouTubeChatDeletionService";

export async function POST(request: NextRequest) {
    const body = (await request.json().catch(() => null)) as { action?: string; messageId?: string } | null;

    if (!body || body.action !== "deleteMessage" || !body.messageId?.trim()) {
        return NextResponse.json({ success: false, error: "La acción o el identificador del mensaje no son válidos." }, { status: 400 });
    }

    try {
        await YouTubeChatDeletionService.deleteMessage(body.messageId);
        return NextResponse.json({ success: true, action: body.action });
    } catch (error) {
        const message = error instanceof Error ? error.message : "No se pudo eliminar el mensaje de YouTube.";
        console.error("[YouTube Moderation API] Error:", error);
        return NextResponse.json({ success: false, error: message }, { status: 502 });
    }
}
