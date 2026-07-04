"use client";

import { Asset } from "@/shared/models/Asset";

import AssetCard from "./AssetCard";

interface Props {
    assets: Asset[];

    value: string;

    onChange(path: string): void;
}

export default function AssetGrid({
    assets,

    value,

    onChange
}: Readonly<Props>) {
    return (
        <div className="asset-grid">
            {assets.map(asset => (
                <AssetCard
                    key={asset.id}

                    asset={asset}

                    selected={asset.path === value}

                    onClick={() => onChange(asset.path)}
                />
            ))}
        </div>
    );
}
