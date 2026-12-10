// server/http/api/activity-feed/route.ts

import { type NextRequest, NextResponse } from "@/server/http/next";

import AlertRepository, { type AlertFeedFilters } from "@/server/modules/alerts/repositories/AlertRepository";

import StreamElementsEventType from "@/shared/alerts/StreamElementsEventType";
import { Platform } from "@/shared/platform/Platform";

const DEFAULT_PAGE_SIZE = 25;
const MAX_PAGE_SIZE = 100;

const PLATFORMS = new Set<string>(Object.values(Platform));
const TYPES = new Set<string>(Object.values(StreamElementsEventType));

/**
 * Lista separada por comas con los valores permitidos (solo los conocidos).
 * Sin el parámetro no se filtra; con el parámetro vacío no se permite ninguno.
 */
function parseList(value: string | null, allowed: Set<string>) {
    if (value === null) return undefined;

    return value.split(",").filter(item => allowed.has(item));
}

function parsePositive(value: string | null, fallback: number) {
    const number = Number(value);

    return Number.isFinite(number) && number >= 1 ? Math.floor(number) : fallback;
}

/**
 * Feed de actividad: todas las alertas recibidas (en cualquier estado),
 * de la más reciente a la más antigua, con filtros y paginación.
 *
 * Parámetros: `page`, `pageSize`, `platform` y `type` (listas separadas por comas) y `q`.
 */
export function GET(request: NextRequest) {
    const params = request.nextUrl.searchParams;

    const filters: AlertFeedFilters = {
        platforms: parseList(params.get("platform"), PLATFORMS),
        types: parseList(params.get("type"), TYPES),
        search: params.get("q")?.slice(0, 100) || undefined
    };

    const pageSize = Math.min(MAX_PAGE_SIZE, parsePositive(params.get("pageSize"), DEFAULT_PAGE_SIZE));

    const total = AlertRepository.feedCount(filters);
    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    const page = Math.min(parsePositive(params.get("page"), 1), totalPages);

    return NextResponse.json({
        items: AlertRepository.feed(filters, page, pageSize),
        typeCounts: AlertRepository.feedTypeCounts(filters),
        page,
        pageSize,
        total,
        totalPages
    });
}
