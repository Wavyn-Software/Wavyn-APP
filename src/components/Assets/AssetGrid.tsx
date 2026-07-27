// src/components/Assets/AssetGrid.tsx
"use client";

import type { Asset } from "@/shared/models/Asset";

import AssetCard from "./AssetCard";

interface Props {
    assets: Asset[];

    value: string;

    onChange(path: string): void;

    onDelete(asset: Asset): void;
}

export default function AssetGrid({ assets, value, onChange, onDelete }: Readonly<Props>) {
    return (
        <div className="asset-grid">
            {assets.map(asset => (
                <AssetCard
                    key={asset.id}
                    asset={asset}
                    selected={asset.path === value}
                    onClick={() => onChange(asset.path)}
                    onDelete={() => onDelete(asset)}
                />
            ))}
        </div>
    );
}
