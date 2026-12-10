// server/http/api/alerts/route.ts

import { type NextRequest, NextResponse } from "@/server/http/next";

import AlertRepository from "@/server/modules/alerts/repositories/AlertRepository";

const PAGE_SIZE = 20;

export async function GET(request: NextRequest) {
    const searchParams = request.nextUrl.searchParams;

    const requestedPage = Number(searchParams.get("page") ?? "1");

    const page = Number.isFinite(requestedPage) ? Math.max(1, Math.floor(requestedPage)) : 1;

    const total = AlertRepository.historyCount();

    const totalPages = Math.max(
        1,

        Math.ceil(total / PAGE_SIZE)
    );

    const currentPage = Math.min(
        page,

        totalPages
    );

    return NextResponse.json({
        playing: AlertRepository.playing(),

        pending: AlertRepository.pending(),

        history: {
            items: AlertRepository.history(
                currentPage,

                PAGE_SIZE
            ),

            page: currentPage,

            pageSize: PAGE_SIZE,

            total,

            totalPages
        }
    });
}
