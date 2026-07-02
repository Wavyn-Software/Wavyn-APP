"use client";

import { useEffect, useState } from "react";

import { Asset } from "@/shared/models/Asset";

export default function useAssets() {
    const [assets, setAssets] = useState<Asset[]>([]);

    async function load() {
        const response = await fetch("/api/assets");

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
