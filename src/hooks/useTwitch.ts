// src/hooks/useTwitch.ts
"use client";

import { useCallback, useEffect, useState } from "react";

export interface TwitchStatus {
    connected: boolean;

    user?: {
        id: string;

        login: string;

        displayName: string;

        broadcasterType: string;

        profileImage: string;
    };
}

export default function useTwitch() {
    const [status, setStatus] = useState<TwitchStatus>({
        connected: false
    });

    const [loading, setLoading] = useState(true);

    const reload = useCallback(async () => {
        setLoading(true);

        try {
            const response = await fetch("/api/twitch/status");

            if (!response.ok) {
                throw new Error();
            }

            setStatus(await response.json());
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        void reload();
    }, [reload]);

    return {
        loading,

        ...status,

        reload
    };
}
