// src/app/api/twitch/login/route.ts

import { cookies } from "next/headers";
import { NextResponse } from "next/server";

import TwitchAuthService from "@/server/modules/twitch/services/TwitchOAuthService";

export async function GET() {
    const state = TwitchAuthService.createState();

    (await cookies()).set("twitch_oauth_state", state, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        maxAge: 60 * 10,
        path: "/"
    });

    return NextResponse.redirect(TwitchAuthService.buildLoginUrl(state));
}
