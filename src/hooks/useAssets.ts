// src/hooks/useAssets.ts

"use client";

import { useEffect, useState } from "react";

import type { Asset } from "@/shared/models/Asset";

export default function useAssets() {
    const [assets, setAssets] = useState<Asset[]>([]);
    const [loading, setLoading] = useState(true);

    async function load() {
        try {
            const response = await fetch("/api/assets");

            if (!response.ok) {
                console.error(await response.text());

                return;
            }

            setAssets(await response.json());
        } finally {
            setLoading(false);
        }
    }

    useEffect(() => {
        load();
    }, []);

    return {
        assets,

        /** Solo durante la primera carga. */
        loading,

        reload: load
    };
}
