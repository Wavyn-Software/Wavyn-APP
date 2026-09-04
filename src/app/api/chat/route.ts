// src/app/api/chat/route.ts

import { NextResponse } from "next/server";

import SettingsRepository from "@/server/repositories/SettingsRepository";

import { type ChatOverlaySettings, DEFAULT_CHAT_OVERLAY_SETTINGS } from "@/shared/models/ChatOverlaySettings";
import { SettingsKey } from "@/shared/settings/SettingsKey";

const SETTINGS_KEY = SettingsKey.CHAT_OVERLAY;

function parseSettings(value: string | null): ChatOverlaySettings {
    if (!value) {
        return DEFAULT_CHAT_OVERLAY_SETTINGS;
    }

    try {
        const parsed = JSON.parse(value) as Partial<ChatOverlaySettings>;

        return {
            ...DEFAULT_CHAT_OVERLAY_SETTINGS,
            ...parsed,
            authorStyle: {
                ...DEFAULT_CHAT_OVERLAY_SETTINGS.authorStyle,
                ...parsed.authorStyle
            },
            messageStyle: {
                ...DEFAULT_CHAT_OVERLAY_SETTINGS.messageStyle,
                ...parsed.messageStyle
            }
        };
    } catch {
        return DEFAULT_CHAT_OVERLAY_SETTINGS;
    }
}

export async function GET() {
    const value = SettingsRepository.get(SETTINGS_KEY);

    return NextResponse.json(parseSettings(value));
}

export async function PUT(request: Request) {
    const body = (await request.json()) as Partial<ChatOverlaySettings>;

    const current = parseSettings(SettingsRepository.get(SETTINGS_KEY));

    const settings: ChatOverlaySettings = {
        ...current,
        ...body,

        messageDuration: Number(body.messageDuration ?? current.messageDuration),

        messageGap: Number(body.messageGap ?? current.messageGap),

        authorStyle: {
            ...current.authorStyle,
            ...body.authorStyle
        },

        messageStyle: {
            ...current.messageStyle,
            ...body.messageStyle
        }
    };

    SettingsRepository.set(SETTINGS_KEY, JSON.stringify(settings));

    return NextResponse.json({
        ok: true,
        settings
    });
}
