// src/components/Assets/AssetGrid.tsx

"use client";

import type { Asset } from "@/shared/models/Asset";

import AssetCard from "@/components/Assets/AssetCard";

interface Props {
    assets: Asset[];

    value: string;

    playing: string | null;

    onPlay(path: string): void;

    onChange(path: string): void;

    onRename(asset: Asset): void;

    onDelete(asset: Asset): void;
}

export default function AssetGrid({ assets, value, playing, onPlay, onChange, onRename, onDelete }: Readonly<Props>) {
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
                    onRename={() => onRename(asset)}
                    onDelete={() => onDelete(asset)}
                />
            ))}
        </div>
    );
}
