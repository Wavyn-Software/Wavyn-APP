"use client";

import { Asset } from "@/shared/models/Asset";
import AssetType from "@/shared/models/AssetType";

interface Props {
    asset: Asset;

    selected: boolean;

    onClick(): void;
}

export default function AssetCard({
    asset,

    selected,

    onClick
}: Readonly<Props>) {
    return (
        <>
            <div className="asset-card__icon">
                {asset.type === AssetType.Image && "🖼"}

                {asset.type === AssetType.Audio && "🎵"}

                {asset.type === AssetType.Video && "🎬"}
            </div>

            <div className="asset-card__info">
                <strong>{asset.name}</strong>

                <small>{asset.mime}</small>
            </div>
            <small>{(asset.size / 1024).toFixed(1)} KB</small>
        </>
    );
}
