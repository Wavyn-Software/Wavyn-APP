// src/hooks/useChannelRewards.ts

import { useEffect, useState } from "react";

import { apiRequest } from "@wavyn/core/lib/api";

import type { Platform } from "@wavyn/core/shared/Platform";

import { t } from "@wavyn/core/i18n";

export interface ChannelReward {
    id: string;
    title: string;
    cost: number;
}

/**
 * Recompensas del canal de la cuenta conectada (Twitch, Kick), para las variantes de la alerta de puntos.
 * Con `enabled` a false no se piden.
 */
export default function useChannelRewards(platform: Platform, enabled: boolean) {
    const [rewards, setRewards] = useState<ChannelReward[]>([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    /** El canal no tiene recompensas de puntos (Twitch: ni afiliado ni partner). */
    const [unavailable, setUnavailable] = useState<string | null>(null);

    useEffect(() => {
        if (!enabled) {
            setRewards([]);
            setError(null);
            setUnavailable(null);
            return;
        }

        let cancelled = false;

        setLoading(true);
        setError(null);
        setUnavailable(null);

        apiRequest<{ rewards: ChannelReward[]; unavailable?: string }>(`/api/rewards?platform=${platform}`, {
            fallbackError: t("app.channelRewards.couldntLoadTheRewards")
        })
            .then(data => {
                if (cancelled) return;

                setRewards([...data.rewards].sort((a, b) => a.cost - b.cost || a.title.localeCompare(b.title)));
                setUnavailable(data.unavailable ?? null);
            })
            .catch(requestError => {
                if (!cancelled) {
                    setRewards([]);
                    setError(requestError instanceof Error ? requestError.message : String(requestError));
                }
            })
            .finally(() => {
                if (!cancelled) setLoading(false);
            });

        return () => {
            cancelled = true;
        };
    }, [platform, enabled]);

    return { rewards, loading, error, unavailable };
}
