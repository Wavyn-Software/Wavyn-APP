// src/app/api/streamelements/login/route.ts

import { cookies } from "next/headers";
import { NextResponse } from "next/server";

import StreamElementsOAuthService from "@/server/services/StreamElementsOAuthService";

export async function GET() {
    const state = StreamElementsOAuthService.createState();

    (await cookies()).set("streamelements_oauth_state", state, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        maxAge: 60 * 10,
        path: "/"
    });

    return NextResponse.redirect(StreamElementsOAuthService.buildLoginUrl(state));
}
