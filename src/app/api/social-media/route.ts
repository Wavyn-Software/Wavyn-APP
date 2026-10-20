// src/app/api/social-media/route.ts

import { NextResponse } from "next/server";

import SettingsRepository from "@/server/repositories/SettingsRepository";

import { DEFAULT_SOCIAL_MEDIA_SETTINGS, type SocialMediaSettings } from "@/shared/models/SocialMediaSettings";
import { parseCustomOverlaySettings } from "@/shared/models/CustomOverlaySettings";

const SETTINGS_KEY = "social-media.overlay";

function parseSettings(value: string | null): SocialMediaSettings {
    if (!value) {
        return DEFAULT_SOCIAL_MEDIA_SETTINGS;
    }

    try {
        const parsed = JSON.parse(value) as Partial<SocialMediaSettings>;

        return {
            ...DEFAULT_SOCIAL_MEDIA_SETTINGS,
            ...parsed,

            custom: parseCustomOverlaySettings(parsed.custom),

            list: parsed.list ?? DEFAULT_SOCIAL_MEDIA_SETTINGS.list,

            width: parsed.width === 1000 ? 500 : (parsed.width ?? DEFAULT_SOCIAL_MEDIA_SETTINGS.width),

            titleStyle: {
                ...DEFAULT_SOCIAL_MEDIA_SETTINGS.titleStyle,
                ...parsed.titleStyle,
                fontId: parsed.titleStyle?.fontId === "default" ? "" : (parsed.titleStyle?.fontId ?? DEFAULT_SOCIAL_MEDIA_SETTINGS.titleStyle.fontId),
                fontSize:
                    parsed.titleStyle?.fontSize === 16
                        ? 30
                        : (parsed.titleStyle?.fontSize ?? DEFAULT_SOCIAL_MEDIA_SETTINGS.titleStyle.fontSize)
            },

            subtitleStyle: {
                ...DEFAULT_SOCIAL_MEDIA_SETTINGS.subtitleStyle,
                ...parsed.subtitleStyle,
                fontId: parsed.subtitleStyle?.fontId === "default" ? "" : (parsed.subtitleStyle?.fontId ?? DEFAULT_SOCIAL_MEDIA_SETTINGS.subtitleStyle.fontId),
                fontSize:
                    parsed.subtitleStyle?.fontSize === 14
                        ? 28
                        : (parsed.subtitleStyle?.fontSize ?? DEFAULT_SOCIAL_MEDIA_SETTINGS.subtitleStyle.fontSize)
            },

            iconStyle: {
                ...DEFAULT_SOCIAL_MEDIA_SETTINGS.iconStyle,
                ...parsed.iconStyle,
                size:
                    parsed.iconStyle?.size === 24
                        ? 64
                        : (parsed.iconStyle?.size ?? DEFAULT_SOCIAL_MEDIA_SETTINGS.iconStyle.size)
            }
        };
    } catch {
        return DEFAULT_SOCIAL_MEDIA_SETTINGS;
    }
}

export async function GET() {
    const value = SettingsRepository.get(SETTINGS_KEY);

    return NextResponse.json(parseSettings(value));
}

export async function PUT(request: Request) {
    const body = (await request.json()) as Partial<SocialMediaSettings>;

    const current = parseSettings(SettingsRepository.get(SETTINGS_KEY));

    const settings: SocialMediaSettings = {
        ...current,
        ...body,

        custom: parseCustomOverlaySettings({ ...current.custom, ...body.custom }),

        list: body.list ?? current.list,

        titleStyle: {
            ...current.titleStyle,
            ...body.titleStyle
        },

        subtitleStyle: {
            ...current.subtitleStyle,
            ...body.subtitleStyle
        },

        iconStyle: {
            ...current.iconStyle,
            ...body.iconStyle
        }
    };

    SettingsRepository.set(SETTINGS_KEY, JSON.stringify(settings));

    return NextResponse.json({
        ok: true,
        settings
    });
}
