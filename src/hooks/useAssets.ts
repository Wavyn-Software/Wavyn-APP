// src/hooks/useAssets.ts

"use client";

import { useEffect, useState } from "react";

import type { Asset } from "@/shared/models/Asset";

export default function useAssets() {
    const [assets, setAssets] = useState<Asset[]>([]);

    async function load() {
        const response = await fetch("/api/assets");

        if (!response.ok) {
            console.error(await response.text());

            return;
        }

        setAssets(await response.json());
    }

    useEffect(() => {
        load();
    }, []);

    return {
        assets,

        reload: load
    };
}
