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

const NO_REWARDS: ChannelReward[] = [];

/**
 * Recompensas del canal de la cuenta conectada (Twitch, Kick), para las variantes de la alerta de puntos.
 * Con `enabled` a false no se piden.
 */
export default function useChannelRewards(platform: Platform, enabled: boolean) {
    /** `unavailable`: el canal no tiene recompensas de puntos (Twitch: ni afiliado ni partner). */
    const [result, setResult] = useState<{ rewards: ChannelReward[]; error?: string; unavailable?: string } | null>(null);

    useEffect(() => {
        if (!enabled) return;

        let cancelled = false;

        apiRequest<{ rewards: ChannelReward[]; unavailable?: string }>(`/api/rewards?platform=${platform}`, {
            fallbackError: t("app.channelRewards.couldntLoadTheRewards")
        })
            .then(({ rewards, unavailable }) => {
                if (cancelled) return;

                setResult({
                    rewards: [...rewards].sort((a, b) => a.cost - b.cost || a.title.localeCompare(b.title)),
                    unavailable
                });
            })
            .catch(error => {
                if (!cancelled) setResult({ rewards: [], error: error instanceof Error ? error.message : String(error) });
            });

        return () => {
            cancelled = true;
            // Las de una plataforma no se muestran en la otra mientras se cargan.
            setResult(null);
        };
    }, [platform, enabled]);

    return {
        rewards: result?.rewards ?? NO_REWARDS,
        loading: enabled && !result,
        error: result?.error ?? null,
        unavailable: result?.unavailable ?? null
    };
}
