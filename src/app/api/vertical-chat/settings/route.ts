import { NextResponse } from "next/server";
import SettingsRepository from "@/server/repositories/SettingsRepository";
import { DEFAULT_VERTICAL_CHAT_OVERLAY_SETTINGS, type VerticalChatOverlaySettings } from "@/shared/models/VerticalChatOverlaySettings";
import { SettingsKey } from "@/shared/settings/SettingsKey";

function readSettings(): VerticalChatOverlaySettings {
    try {
        const saved = SettingsRepository.get(SettingsKey.VERTICAL_CHAT_OVERLAY);
        const parsed = saved ? JSON.parse(saved) : {};
        return {
            ...DEFAULT_VERTICAL_CHAT_OVERLAY_SETTINGS,
            ...parsed,
            authorStyle: { ...DEFAULT_VERTICAL_CHAT_OVERLAY_SETTINGS.authorStyle, ...parsed.authorStyle },
            messageStyle: { ...DEFAULT_VERTICAL_CHAT_OVERLAY_SETTINGS.messageStyle, ...parsed.messageStyle }
        };
    } catch {
        return DEFAULT_VERTICAL_CHAT_OVERLAY_SETTINGS;
    }
}

export async function GET() {
    return NextResponse.json(readSettings());
}

export async function PUT(request: Request) {
    const body = (await request.json()) as Partial<VerticalChatOverlaySettings>;
    const current = readSettings();
    const settings: VerticalChatOverlaySettings = {
        ...current, ...body,
        authorStyle: { ...current.authorStyle, ...body.authorStyle },
        messageStyle: { ...current.messageStyle, ...body.messageStyle }
    };
    SettingsRepository.set(SettingsKey.VERTICAL_CHAT_OVERLAY, JSON.stringify(settings));
    return NextResponse.json({ ok: true, settings });
}
