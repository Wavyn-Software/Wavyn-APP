// src/app/api/be-right-back/route.ts

import { NextResponse } from "next/server";

import SettingsRepository from "@/server/repositories/SettingsRepository";

import { type BeRightBackSettings as BRBSettings } from "@/shared/models/BeRightBackSettings";

const SETTINGS_KEY = "be-right-back.overlay";

function parseSettings(value: string | null): BRBSettings {
    if (!value) {
        return {
            html: "",
            css: "",
            js: ""
        };
    }

    try {
        const parsed = JSON.parse(value) as Partial<BRBSettings>;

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
    const body = (await request.json()) as Partial<BRBSettings>;

    const current = parseSettings(SettingsRepository.get(SETTINGS_KEY));

    const settings: BRBSettings = {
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
