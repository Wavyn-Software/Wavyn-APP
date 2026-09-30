// src/app/api/multi-chat/settings/route.ts

import { NextResponse } from "next/server";

import SettingsRepository from "@/server/repositories/SettingsRepository";

import { DEFAULT_MULTI_CHAT_OVERLAY_SETTINGS, type MultiChatSettings } from "@/shared/models/MultiChatSettings";

import { SettingsKey } from "@/shared/settings/SettingsKey";

function parseSettings(value: string | null): MultiChatSettings {
    if (!value) {
        return DEFAULT_MULTI_CHAT_OVERLAY_SETTINGS;
    }

    try {
        const parsed = JSON.parse(value) as Partial<MultiChatSettings>;

        return {
            ...DEFAULT_MULTI_CHAT_OVERLAY_SETTINGS,

            ...parsed,

            enableChats: {
                ...DEFAULT_MULTI_CHAT_OVERLAY_SETTINGS.enableChats,
                ...parsed.enableChats
            }
        };
    } catch {
        return DEFAULT_MULTI_CHAT_OVERLAY_SETTINGS;
    }
}

export async function GET() {
    const value = SettingsRepository.get(SettingsKey.MULTI_CHAT_OVERLAY);

    return NextResponse.json(parseSettings(value));
}

export async function PUT(request: Request) {
    const body = (await request.json()) as Partial<MultiChatSettings>;

    const current = parseSettings(SettingsRepository.get(SettingsKey.MULTI_CHAT_OVERLAY));

    const settings: MultiChatSettings = {
        ...current,

        ...body,

        enableChats: {
            ...current.enableChats,
            ...body.enableChats
        }
    };

    SettingsRepository.set(SettingsKey.MULTI_CHAT_OVERLAY, JSON.stringify(settings));

    return NextResponse.json({
        ok: true,
        settings
    });
}
