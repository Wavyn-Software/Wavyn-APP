"use client";

import { Asset } from "@/shared/models/Asset";
import AssetType from "@/shared/models/AssetType";

interface Props {
    asset: Asset | null;
}

export default function AssetPreview({ asset }: Readonly<Props>) {
    if (!asset) {
        return <div className="asset-preview">Sin selección</div>;
    }

    switch (asset.type) {
        case AssetType.Image:
            return (
                <img
                    src={asset.url}
                    alt={asset.name}
                    width={240}
                />
            );

        case AssetType.Audio:
            return (
                <audio
                    controls
                    src={asset.url}
                />
            );

        case AssetType.Video:
            return (
                <video
                    controls
                    width={240}
                    src={asset.url}
                />
            );

        default:
            return null;
    }
}
