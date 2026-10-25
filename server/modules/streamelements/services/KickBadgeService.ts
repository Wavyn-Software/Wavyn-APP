// server/modules/streamelements/services/KickBadgeService.ts

import { AppConfig } from "@/config/app";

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

// Los SVG locales están en /public/badges/kick y los sirve Next.js. Se comprueba
// por URL (la misma que usará el navegador) para no depender de la carpeta desde
// la que se ejecuta el backend, que es distinta en desarrollo y en la app instalada.
const LOCAL_BADGE_PATH = "/badges/kick";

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

    /**
     * id del badge → URL del SVG local si Next.js lo sirve, null si no existe
     * (404) o undefined si Next.js no responde; esto último no se guarda en
     * caché para volver a comprobarlo en el siguiente mensaje.
     */
    private readonly localBadges = new AsyncCache<string | null | undefined>(
        async badgeId => {
            const url = `${LOCAL_BADGE_PATH}/${encodeURIComponent(badgeId)}.svg`;

            try {
                const response = await fetch(`${AppConfig.web}${url}`, { method: "HEAD" });

                return response.ok ? url : null;
            } catch {
                return undefined;
            }
        },
        result => result !== undefined
    );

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

        const apiBadges: Array<{ id: string; imageUrl?: string }> = [];

        // La API no devuelve badges_v2 en orden (p. ej. GoldenK con sort_order 4
        // antes que el nivel con 1): se ordenan por su sort_order.
        const badgesV2 = [...(identity?.badges_v2 ?? [])].sort(
            (a, b) => (a.sort_order ?? Number.MAX_SAFE_INTEGER) - (b.sort_order ?? Number.MAX_SAFE_INTEGER)
        );

        for (const badge of badgesV2) {
            // Kick devuelve también los badges disponibles para el usuario; solo
            // los seleccionados representan los que aparecen junto a su nombre.
            if (badge.selected === false) continue;

            const level = Number(badge.metadata?.level ?? 0);

            // El nivel 1 lo tienen todos los usuarios: no se muestra.
            if (badge.name === "level" && level <= 1) continue;

            apiBadges.push({
                id: badge.name === "level" ? `level:${level}` : badge.name,
                imageUrl: badge.image_url
            });
        }

        const resolvedBadges: ChatBadge[] = [];

        const add = async (id: string | undefined) => {
            if (!id || resolvedBadges.some(item => item.id === id)) return;

            const apiBadge = apiBadges.find(badge => badge.id === id);

            resolvedBadges.push({
                id,
                imageUrl: await this.getBadgeImageUrl(id, apiBadge?.imageUrl)
            });
        };

        // Mismo orden que Kick, sin reordenar: primero los badges_v2 seleccionados
        // (p. ej. el nivel) y después los del mensaje en el orden en que llegan
        // (p. ej. bot → moderator → verified).
        for (const badge of apiBadges) {
            await add(badge.id);
        }

        // Si el mensaje no trae badges, los de la identidad.
        const badgeList: BadgeData[] = badges?.length ? badges : (identity?.badges?.filter(badge => badge.active) ?? []);

        for (const badge of badgeList) {
            await add(badge?.type ?? badge?.id);
        }

        return resolvedBadges;
    }
}

export default new KickBadgeService();
