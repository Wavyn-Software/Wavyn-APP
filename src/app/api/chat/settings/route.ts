// src/app/api/chat/settings/route.ts

import { NextResponse } from "next/server";

import SettingsRepository from "@/server/repositories/SettingsRepository";

import { type ChatOverlaySettings, DEFAULT_CHAT_OVERLAY_SETTINGS } from "@/shared/models/ChatOverlaySettings";

import { SettingsKey } from "@/shared/settings/SettingsKey";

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
            },

            ignoreUsers: {
                ...DEFAULT_CHAT_OVERLAY_SETTINGS.ignoreUsers,
                ...parsed.ignoreUsers
            },

            ignoreCommands: {
                ...DEFAULT_CHAT_OVERLAY_SETTINGS.ignoreCommands,
                ...parsed.ignoreCommands
            },

            enableChats: {
                ...DEFAULT_CHAT_OVERLAY_SETTINGS.enableChats,
                ...parsed.enableChats
            },

            enableEmote: {
                ...DEFAULT_CHAT_OVERLAY_SETTINGS.enableEmote,
                ...parsed.enableEmote
            }
        };
    } catch {
        return DEFAULT_CHAT_OVERLAY_SETTINGS;
    }
}

export async function GET() {
    const value = SettingsRepository.get(SettingsKey.CHAT_OVERLAY);

    return NextResponse.json(parseSettings(value));
}

export async function PUT(request: Request) {
    const body = (await request.json()) as Partial<ChatOverlaySettings>;

    const current = parseSettings(SettingsRepository.get(SettingsKey.CHAT_OVERLAY));

    const settings: ChatOverlaySettings = {
        ...current,

        ...body,

        broadcasterBubbleOpacity: Number(body.broadcasterBubbleOpacity ?? current.broadcasterBubbleOpacity),

        broadcasterBubbleColor: String(body.broadcasterBubbleColor ?? current.broadcasterBubbleColor),

        broadcasterBadgeHeight: Number(body.broadcasterBadgeHeight ?? current.broadcasterBadgeHeight),

        broadcasterBubblePosition: body.broadcasterBubblePosition ?? current.broadcasterBubblePosition,

        viewerBubbleOpacity: Number(body.viewerBubbleOpacity ?? current.viewerBubbleOpacity),

        viewerBubbleColor: String(body.viewerBubbleColor ?? current.viewerBubbleColor),

        viewerBadgeHeight: Number(body.viewerBadgeHeight ?? current.viewerBadgeHeight),

        viewerBubblePosition: body.viewerBubblePosition ?? current.viewerBubblePosition,

        messageBubbleOpacity: Number(body.messageBubbleOpacity ?? current.messageBubbleOpacity),

        messageBubbleColor: String(body.messageBubbleColor ?? current.messageBubbleColor),

        messageBubblePosition: body.messageBubblePosition ?? current.messageBubblePosition,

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

    SettingsRepository.set(SettingsKey.CHAT_OVERLAY, JSON.stringify(settings));

    return NextResponse.json({
        ok: true,
        settings
    });
}
