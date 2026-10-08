// src/app/api/starting-soon/route.ts

import { NextResponse } from "next/server";

import SettingsRepository from "@/server/repositories/SettingsRepository";

import { type StartingSoonSettings } from "@/shared/models/StartingSoonSettings";

const SETTINGS_KEY = "starting-soon.overlay";

function parseSettings(value: string | null): StartingSoonSettings {
    if (!value) {
        return {
            html: "",
            css: "",
            js: ""
        };
    }

    try {
        const parsed = JSON.parse(value) as Partial<StartingSoonSettings>;

        return {
            html: String(parsed.html ?? ""),
            css: String(parsed.css ?? ""),
            js: String(parsed.js ?? "")
        };
    } catch {
        return {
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
    const body = (await request.json()) as Partial<StartingSoonSettings>;

    const current = parseSettings(SettingsRepository.get(SETTINGS_KEY));

    const settings: StartingSoonSettings = {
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
