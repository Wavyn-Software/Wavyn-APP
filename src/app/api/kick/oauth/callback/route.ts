import { NextRequest, NextResponse } from "next/server";
import StreamElementsService from "@/server/modules/streamelements/services/StreamElementsService";
import ApplicationStatusService from "@/server/services/ApplicationStatusService";
import { Platform } from "@/shared/platform/Platform";

function successResponse() {
    return new NextResponse(`<!doctype html><html lang="es"><meta charset="utf-8"><title>Kick conectado</title><body style="background:#111;color:white;font-family:Arial;text-align:center;padding:4rem"><h1>Kick conectado correctamente</h1><p>Esta ventana se cerrará automáticamente.</p><script>setTimeout(()=>window.close(),3000)</script></body></html>`, { headers: { "Content-Type": "text/html; charset=utf-8" } });
}

export async function GET(request: NextRequest) {
    const clientId = request.nextUrl.searchParams.get("client_id");
    const accessToken = request.nextUrl.searchParams.get("access_token");
    const refreshToken = request.nextUrl.searchParams.get("refresh_token");
    const expiresAt = Number(request.nextUrl.searchParams.get("expiry_date"));
    if (!clientId || !accessToken || !refreshToken || !Number.isFinite(expiresAt)) return NextResponse.json({ error: "missing_or_invalid_tokens" }, { status: 400 });
    StreamElementsService.setWidgetModerationClientId(Platform.Kick, clientId);
    StreamElementsService.setWidgetModerationAccessToken(Platform.Kick, accessToken);
    StreamElementsService.setWidgetModerationRefreshToken(Platform.Kick, refreshToken);
    StreamElementsService.setWidgetModerationExpiresAt(Platform.Kick, expiresAt);
    ApplicationStatusService.notifyChanged();
    return successResponse();
}

export async function DELETE() {
    StreamElementsService.clearWidgetModerationClientId(Platform.Kick);
    StreamElementsService.clearWidgetModerationAccessToken(Platform.Kick);
    StreamElementsService.clearWidgetModerationRefreshToken(Platform.Kick);
    StreamElementsService.clearWidgetModerationExpiresAt(Platform.Kick);
    ApplicationStatusService.notifyChanged();
    return NextResponse.json({ status: "success" });
}
