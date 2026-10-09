// src/app/api/ending/route.ts

import { NextResponse } from "next/server";

import SettingsRepository from "@/server/repositories/SettingsRepository";

import { type EndingOverlaySettings } from "@/shared/models/EndingOverlaySettings";

const SETTINGS_KEY = "ending.overlay";

function parseSettings(value: string | null): EndingOverlaySettings {
    if (!value) {
        return {
            customOverlay: false,

            html: "",
            css: "",
            js: ""
        };
    }

    try {
        const parsed = JSON.parse(value) as Partial<EndingOverlaySettings>;

        return {
            customOverlay: Boolean(parsed.customOverlay ?? false),

            html: String(parsed.html ?? ""),
            css: String(parsed.css ?? ""),
            js: String(parsed.js ?? "")
        };
    } catch {
        return {
            customOverlay: false,

            html: "",
            css: "",
            js: ""
        };
    }
}

export async function GET() {
    const value = SettingsRepository.get(SETTINGS_KEY);

    return NextResponse.json(parseSettings(value));
}

export async function PUT(request: Request) {
    const body = (await request.json()) as Partial<EndingOverlaySettings>;

    const current = parseSettings(SettingsRepository.get(SETTINGS_KEY));

    const settings: EndingOverlaySettings = {
        customOverlay: Boolean(body.customOverlay ?? current.customOverlay),

        html: String(body.html ?? current.html),
        css: String(body.css ?? current.css),
        js: String(body.js ?? current.js)
    };

    SettingsRepository.set(SETTINGS_KEY, JSON.stringify(settings));

    return NextResponse.json({
        ok: true,
        settings
    });
}
