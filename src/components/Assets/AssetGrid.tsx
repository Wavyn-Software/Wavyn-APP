// src/components/Assets/AssetGrid.tsx

"use client";

import type { Asset } from "@/shared/models/Asset";

import AssetCard from "./AssetCard";

interface Props {
    assets: Asset[];

    value: string;

    playing: string | null;

    progress: number;

    onChange(path: string): void;

    onPlay(path: string): void;

    onDelete(asset: Asset): void;
}

export default function AssetGrid({ assets, value, playing, progress, onChange, onPlay, onDelete }: Readonly<Props>) {
    return (
        <div className="asset-grid">
            {assets.map(asset => (
                <AssetCard
                    key={asset.id}
                    asset={asset}
                    selected={asset.path === value}
                    playing={playing === asset.path}
                    onClick={() => onChange(asset.path)}
                    onPlay={() => onPlay(asset.path)}
                    onDelete={() => onDelete(asset)}
                />
            ))}
        </div>
    );
}
