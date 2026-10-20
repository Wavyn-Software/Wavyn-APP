// src/app/api/wa-chat/settings/route.ts

import { NextResponse } from "next/server";

import SettingsRepository from "@/server/repositories/SettingsRepository";

import { DEFAULT_WACHAT_OVERLAY_SETTINGS, type WaChatOverlaySettings } from "@/shared/models/WaChatOverlaySettings";

import { SettingsKey } from "@/shared/settings/SettingsKey";

function parseSettings(value: string | null): WaChatOverlaySettings {
    if (!value) {
        return DEFAULT_WACHAT_OVERLAY_SETTINGS;
    }

    try {
        const parsed = JSON.parse(value) as Partial<WaChatOverlaySettings>;

        return {
            ...DEFAULT_WACHAT_OVERLAY_SETTINGS,

            ...parsed,

            authorStyle: {
                ...DEFAULT_WACHAT_OVERLAY_SETTINGS.authorStyle,
                ...parsed.authorStyle
            },

            messageStyle: {
                ...DEFAULT_WACHAT_OVERLAY_SETTINGS.messageStyle,
                ...parsed.messageStyle
            },

            ignoreUsers: {
                ...DEFAULT_WACHAT_OVERLAY_SETTINGS.ignoreUsers,
                ...parsed.ignoreUsers
            },

            ignoreCommands: {
                ...DEFAULT_WACHAT_OVERLAY_SETTINGS.ignoreCommands,
                ...parsed.ignoreCommands
            },

            enableChats: {
                ...DEFAULT_WACHAT_OVERLAY_SETTINGS.enableChats,
                ...parsed.enableChats
            },

            enableEmote: {
                ...DEFAULT_WACHAT_OVERLAY_SETTINGS.enableEmote,
                ...parsed.enableEmote
            }
        };
    } catch {
        return DEFAULT_WACHAT_OVERLAY_SETTINGS;
    }
}

export async function GET() {
    const value = SettingsRepository.get(SettingsKey.WA_CHAT_OVERLAY);

    return NextResponse.json(parseSettings(value));
}

export async function PUT(request: Request) {
    const body = (await request.json()) as Partial<WaChatOverlaySettings>;

    const current = parseSettings(SettingsRepository.get(SettingsKey.WA_CHAT_OVERLAY));

    const settings: WaChatOverlaySettings = {
        ...current,

        ...body,

        broadcasterBubbleOpacity: Number(body.broadcasterBubbleOpacity ?? current.broadcasterBubbleOpacity),

        broadcasterBubbleColor: String(body.broadcasterBubbleColor ?? current.broadcasterBubbleColor),

        viewerBubbleOpacity: Number(body.viewerBubbleOpacity ?? current.viewerBubbleOpacity),

        viewerBubbleColor: String(body.viewerBubbleColor ?? current.viewerBubbleColor),

        imageHeight: Number(body.imageHeight ?? current.imageHeight),

        emoteTypeImageHeight: Number(body.emoteTypeImageHeight ?? current.emoteTypeImageHeight),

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

    SettingsRepository.set(SettingsKey.WA_CHAT_OVERLAY, JSON.stringify(settings));

    return NextResponse.json({
        ok: true,
        settings
    });
}
