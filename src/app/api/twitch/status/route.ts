// src/app/api/twitch/status/route.ts

import { NextResponse } from "next/server";

import SettingsRepository from "@/server/repositories/SettingsRepository";

export async function GET() {
    const userId = SettingsRepository.get("twitch.user_id");

    if (!userId) {
        return NextResponse.json({
            connected: false
        });
    }

    return NextResponse.json({
        connected: true,

        user: {
            id: userId,

            login: SettingsRepository.get("twitch.login"),

            displayName: SettingsRepository.get("twitch.display_name"),

            broadcasterType: SettingsRepository.get("twitch.broadcaster_type"),

            profileImage: SettingsRepository.get("twitch.profile_image_url")
        }
    });
}
