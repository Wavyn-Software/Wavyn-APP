// server/modules/streamelements/services/KickBadgeService.ts

import { access } from "node:fs/promises";
import path from "node:path";

import AsyncCache from "@/server/cache/AsyncCache";

import type { ChatBadge } from "./ChatBadgeService";

interface KickBadge {
    type: string;
    text: string;
    active: boolean;
    sort_order: number;
}

interface KickBadgeV2 {
    name: string;
    badge_type: string;
    image_url?: string;
    metadata?: Record<string, unknown>;
    selected?: boolean;
    sort_order?: number;
}

interface KickIdentity {
    badges?: KickBadge[];
    badges_v2?: KickBadgeV2[];
}

interface KickIdentityResponse {
    status?: {
        error: boolean;
        code: number;
        message: string;
    };
    data?: {
        identity?: KickIdentity;
    };
}

interface KickChannelResponse {
    id?: number;
}

interface BadgeData {
    set_id?: string;
    id?: string;
    type?: string;
    sort_order?: number;
}

const GLOBAL_BADGE_BASE_URL = "https://cpwemotes.co.uk/kick/kickBadges";

// Second API: https://www.kickdatabase.com/kickBadges/

// Carpeta /public con los SVG de los badges: junto al proyecto en desarrollo y,
// en la app instalada (el backend se ejecuta en resources/server), en resources/public.
const PUBLIC_BADGE_PATHS = [
    path.join(process.cwd(), "public", "badges", "kick"),
    path.join(process.cwd(), "..", "public", "badges", "kick")
];

async function fetchJson<T>(url: string): Promise<T> {
    const response = await fetch(url);

    if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
    }

    return (await response.json()) as T;
}

class KickBadgeService {
    /** slug del canal → id del canal. */
    private readonly channels = new AsyncCache<string | undefined>(
        async channelSlug => {
            try {
                const data = await fetchJson<KickChannelResponse>(
                    `https://kick.com/api/v2/channels/${encodeURIComponent(channelSlug)}`
                );

                return data.id ? String(data.id) : undefined;
            } catch (error) {
                console.error(`[KickBadgeService] Failed to resolve channel ${channelSlug}:`, error);

                return undefined;
            }
        },
        channelId => channelId !== undefined
    );

    /** `${channelId}:${userId}` → identidad del usuario en el canal. */
    private readonly identities = new AsyncCache<KickIdentity | undefined>(
        async key => {
            const [channelId, userId] = key.split(":");

            try {
                const result = await fetchJson<KickIdentityResponse>(
                    `https://kick.com/api/v2/channels/${channelId}/users/${encodeURIComponent(userId)}/identity`
                );

                return result.data?.identity;
            } catch (error) {
                console.error(`[KickBadgeService] Failed to load badges for ${userId}:`, error);

                return undefined;
            }
        },
        identity => identity !== undefined
    );

    /** id del badge → URL del SVG local, si existe en /public. */
    private readonly localBadges = new AsyncCache<string | undefined>(async badgeId => {
        for (const directory of PUBLIC_BADGE_PATHS) {
            try {
                await access(path.join(directory, `${badgeId}.svg`));

                return `/badges/kick/${encodeURIComponent(badgeId)}.svg`;
            } catch {
                // No está en esta carpeta: se prueba la siguiente.
            }
        }

        return undefined;
    });

    /**
     * Imagen de un badge: primero el SVG local de /public; si no existe, la
     * imagen que devuelve la API de Kick para el usuario y, por último, el CDN.
     */
    private async getBadgeImageUrl(badgeId: string, apiImageUrl?: string): Promise<string> {
        return (
            (await this.localBadges.get(badgeId)) ?? apiImageUrl ?? `${GLOBAL_BADGE_BASE_URL}/${encodeURIComponent(badgeId)}.svg`
        );
    }

    /** Identidad del usuario en el canal; undefined si la API de Kick no responde. */
    private async getIdentity(channelSlug: string, userId: string) {
        const channelId = await this.channels.get(channelSlug);

        return channelId ? this.identities.get(`${channelId}:${userId}`) : undefined;
    }

    async resolveAll(
        channelSlug: string,
        userId: string,
        badges?: Array<{ set_id?: string; id?: string }>
    ): Promise<ChatBadge[]> {
        // La identidad aporta las imágenes de la API (suscriptor, nivel…), pero
        // si no responde se siguen mostrando los badges que trae el mensaje.
        const identity = await this.getIdentity(channelSlug, userId);

        const apiBadges: Array<{ id: string; imageUrl?: string; sort_order?: number }> = [];

        for (const badge of identity?.badges_v2 ?? []) {
            // Kick devuelve también los badges disponibles para el usuario; solo
            // los seleccionados representan los que aparecen junto a su nombre.
            if (badge.selected === false) continue;

            const level = Number(badge.metadata?.level ?? 0);

            // El nivel 1 lo tienen todos los usuarios: no se muestra.
            if (badge.name === "level" && level <= 1) continue;

            apiBadges.push({
                id: badge.name === "level" ? `level:${level}` : badge.name,
                imageUrl: badge.image_url,
                sort_order: badge.sort_order
            });
        }

        const resolvedBadges: ChatBadge[] = [];

        const add = async (id: string | undefined, sortOrder?: number) => {
            if (!id || resolvedBadges.some(item => item.id === id)) return;

            const apiBadge = apiBadges.find(badge => badge.id === id);

            resolvedBadges.push({
                id,
                imageUrl: await this.getBadgeImageUrl(id, apiBadge?.imageUrl),
                sort_order: sortOrder ?? apiBadge?.sort_order
            });
        };

        // Solo resolvemos los badges presentes en el mensaje. badges_v2 también
        // contiene insignias disponibles que el usuario no tiene seleccionadas.
        const badgeList: BadgeData[] = badges?.length ? badges : (identity?.badges?.filter(badge => badge.active) ?? []);

        for (const badge of badgeList) {
            await add(badge?.type ?? badge?.id, badge?.sort_order);
        }

        // Los niveles de Kick solo aparecen en badges_v2, no en los badges
        // normales del mensaje. Añadimos únicamente el nivel activo del usuario.
        for (const badge of apiBadges) {
            if (badge.id.startsWith("level:")) await add(badge.id, badge.sort_order);
        }

        const normalizeBadgeId = (id: string) => {
            const normalized = id.toLowerCase();

            if (normalized === "mod") return "moderator";
            if (normalized === "streamer") return "broadcaster";

            return normalized;
        };
        const kickRoleOrder: Record<string, number> = { vip: 0, moderator: 1, broadcaster: 2 };

        return resolvedBadges
            .map((badge, index) => ({ badge, index, id: normalizeBadgeId(badge.id) }))
            .sort((a, b) => {
                const aRole = kickRoleOrder[a.id];
                const bRole = kickRoleOrder[b.id];
                const aVerified = a.id === "verified";
                const bVerified = b.id === "verified";

                if (aVerified || bVerified) return aVerified ? (bVerified ? 0 : 1) : -1;

                if (aRole !== undefined || bRole !== undefined) {
                    if (aRole === undefined) return -1;
                    if (bRole === undefined) return 1;
                    return aRole - bRole;
                }

                // Los niveles se ordenan por número, con el resto de badges
                // conservando el orden que Kick envía.
                const aLevel = new RegExp(/^level:(\d+)$/).exec(a.id);
                const bLevel = new RegExp(/^level:(\d+)$/).exec(b.id);
                if (aLevel && bLevel) return Number(aLevel[1]) - Number(bLevel[1]);

                return (a.badge.sort_order ?? a.index) - (b.badge.sort_order ?? b.index) || a.index - b.index;
            })
            .map(({ badge }) => badge);
    }
}

export default new KickBadgeService();
