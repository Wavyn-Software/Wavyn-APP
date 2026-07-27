// src/app/api/event/route.ts

import { NextResponse } from "next/server";

import SettingsRepository from "@/server/repositories/SettingsRepository";

import { DEFAULT_EVENT_OVERLAY_SETTINGS, type EventOverlaySettings } from "@/shared/models/EventOverlaySettings";

const SETTINGS_KEY = "event.overlay";

function parseSettings(value: string | null): EventOverlaySettings {
    if (!value) {
        return DEFAULT_EVENT_OVERLAY_SETTINGS;
    }

    try {
        const parsed = JSON.parse(value) as Partial<EventOverlaySettings>;

        return {
            ...DEFAULT_EVENT_OVERLAY_SETTINGS,
            ...parsed,

            titleStyle: {
                ...DEFAULT_EVENT_OVERLAY_SETTINGS.titleStyle,
                ...parsed.titleStyle
            },

            subtitleStyle: {
                ...DEFAULT_EVENT_OVERLAY_SETTINGS.subtitleStyle,
                ...parsed.subtitleStyle
            },

            dateStyle: {
                ...DEFAULT_EVENT_OVERLAY_SETTINGS.dateStyle,
                ...parsed.dateStyle
            },

            timeStyle: {
                ...DEFAULT_EVENT_OVERLAY_SETTINGS.timeStyle,
                ...parsed.timeStyle
            },

            countdownStyle: {
                ...DEFAULT_EVENT_OVERLAY_SETTINGS.countdownStyle,
                ...parsed.countdownStyle
            }
        };
    } catch {
        return DEFAULT_EVENT_OVERLAY_SETTINGS;
    }
}

export async function GET() {
    const value = SettingsRepository.get(SETTINGS_KEY);

    return NextResponse.json(parseSettings(value));
}

export async function PUT(request: Request) {
    const body = (await request.json()) as Partial<EventOverlaySettings>;

    const current = parseSettings(SettingsRepository.get(SETTINGS_KEY));

    const settings: EventOverlaySettings = {
        ...current,
        ...body,

        title: String(body.title ?? current.title),

        subtitle: String(body.subtitle ?? current.subtitle),

        date: String(body.date ?? current.date),

        time: String(body.time ?? current.time),

        image: String(body.image ?? current.image),

        titleStyle: {
            ...current.titleStyle,
            ...body.titleStyle
        },

        subtitleStyle: {
            ...current.subtitleStyle,
            ...body.subtitleStyle
        },

        dateStyle: {
            ...current.dateStyle,
            ...body.dateStyle
        },

        timeStyle: {
            ...current.timeStyle,
            ...body.timeStyle
        },

        countdownStyle: {
            ...current.countdownStyle,
            ...body.countdownStyle
        }
    };

    SettingsRepository.set(SETTINGS_KEY, JSON.stringify(settings));

    return NextResponse.json({
        ok: true,
        settings
    });
}
