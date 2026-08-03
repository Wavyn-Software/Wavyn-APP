// src/app/api/streamelements/callback/route.ts

import { cookies } from "next/headers";
import { type NextRequest, NextResponse } from "next/server";

import ApplicationStatusService from "@/server/services/ApplicationStatusService";
import StreamElementsOAuthService from "@/server/services/StreamElementsOAuthService";
import StreamElementsService from "@/server/services/StreamElementsService";

export async function GET(request: NextRequest) {
    const searchParams = request.nextUrl.searchParams;

    try {
        await StreamElementsOAuthService.completeAuthentication({
            code: searchParams.get("code"),

            state: searchParams.get("state"),

            expectedState: (await cookies()).get("streamelements_oauth_state")?.value
        });

        await StreamElementsService.synchronizeUser();

        ApplicationStatusService.notifyChanged();

        return NextResponse.redirect(new URL("/dashboard", request.url));
    } catch (error) {
        return NextResponse.json(
            {
                error: error instanceof Error ? error.message : String(error)
            },
            {
                status: 400
            }
        );
    }
}
