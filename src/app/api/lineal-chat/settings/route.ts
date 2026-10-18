// src/app/api/lineal-chat/settings/route.ts

import { NextResponse } from "next/server";

import SettingsRepository from "@/server/repositories/SettingsRepository";

import { DEFAULT_LINEAL_CHAT_OVERLAY_SETTINGS, type LinealChatOverlaySettings } from "@/shared/models/LinealChatOverlaySettings";

import { SettingsKey } from "@/shared/settings/SettingsKey";

function parseSettings(value: string | null): LinealChatOverlaySettings {
    if (!value) {
        return DEFAULT_LINEAL_CHAT_OVERLAY_SETTINGS;
    }

    try {
        const parsed = JSON.parse(value) as Partial<LinealChatOverlaySettings>;

        return {
            ...DEFAULT_LINEAL_CHAT_OVERLAY_SETTINGS,

            ...parsed,

            authorStyle: {
                ...DEFAULT_LINEAL_CHAT_OVERLAY_SETTINGS.authorStyle,
                ...parsed.authorStyle
            },

            messageStyle: {
                ...DEFAULT_LINEAL_CHAT_OVERLAY_SETTINGS.messageStyle,
                ...parsed.messageStyle
            },

            ignoreUsers: {
                ...DEFAULT_LINEAL_CHAT_OVERLAY_SETTINGS.ignoreUsers,
                ...parsed.ignoreUsers
            },

            ignoreCommands: {
                ...DEFAULT_LINEAL_CHAT_OVERLAY_SETTINGS.ignoreCommands,
                ...parsed.ignoreCommands
            },

            enableChats: {
                ...DEFAULT_LINEAL_CHAT_OVERLAY_SETTINGS.enableChats,
                ...parsed.enableChats
            },

            enableEmote: {
                ...DEFAULT_LINEAL_CHAT_OVERLAY_SETTINGS.enableEmote,
                ...parsed.enableEmote
            }
        };
    } catch {
        return DEFAULT_LINEAL_CHAT_OVERLAY_SETTINGS;
    }
}

export async function GET() {
    const value = SettingsRepository.get(SettingsKey.LINEAL_CHAT_OVERLAY);

    return NextResponse.json(parseSettings(value));
}

export async function PUT(request: Request) {
    const body = (await request.json()) as Partial<LinealChatOverlaySettings>;

    const current = parseSettings(SettingsRepository.get(SettingsKey.LINEAL_CHAT_OVERLAY));

    const settings: LinealChatOverlaySettings = {
        ...current,

        ...body,

        backgroundColor: body.backgroundColor ?? current.backgroundColor,

        backgroundOpacity: body.backgroundOpacity ?? current.backgroundOpacity,

        backgroundHeight: body.backgroundHeight ?? current.backgroundHeight,

        backgroundPosition: body.backgroundPosition ?? current.backgroundPosition,

        authorStyle: {
            ...current.authorStyle,
            ...body.authorStyle
        },

        messageStyle: {
            ...current.messageStyle,
            ...body.messageStyle
        },

        ignoreUsers: {
            ...current.ignoreUsers,
            ...body.ignoreUsers
        },

        enableChats: {
            ...current.enableChats,
            ...body.enableChats
        }
    };

    SettingsRepository.set(SettingsKey.LINEAL_CHAT_OVERLAY, JSON.stringify(settings));

    return NextResponse.json({
        ok: true,
        settings
    });
}
