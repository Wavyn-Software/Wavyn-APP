// src/app/api/social-media/route.ts

import { NextResponse } from "next/server";

import SettingsRepository from "@/server/repositories/SettingsRepository";

import { DEFAULT_SOCIAL_MEDIA_SETTINGS, type SocialMediaSettings } from "@/shared/models/SocialMediaSettings";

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

            list: parsed.list ?? DEFAULT_SOCIAL_MEDIA_SETTINGS.list,

            titleStyle: {
                ...DEFAULT_SOCIAL_MEDIA_SETTINGS.titleStyle,
                ...parsed.titleStyle
            },

            subtitleStyle: {
                ...DEFAULT_SOCIAL_MEDIA_SETTINGS.subtitleStyle,
                ...parsed.subtitleStyle
            },

            iconStyle: {
                ...DEFAULT_SOCIAL_MEDIA_SETTINGS.iconStyle,
                ...parsed.iconStyle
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
