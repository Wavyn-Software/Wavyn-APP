// src/components/Assets/AssetPreview.tsx
"use client";

import type { Asset } from "@/shared/models/Asset";
import AssetType from "@/shared/models/AssetType";

interface Props {
    asset: Asset | null;
}

export default function AssetPreview({ asset }: Readonly<Props>) {
    if (!asset) {
        return null;
    }

    return (
        <div className="asset-preview">
            <div className="asset-preview-header">
                <span>Seleccionado</span>

                <strong>{asset.name}</strong>
            </div>

            <div className="asset-preview-content">
                {asset.type === AssetType.Image && (
                    <img
                        src={asset.url}
                        alt={asset.name}
                    />
                )}

                {asset.type === AssetType.Audio && (
                    <audio
                        controls
                        src={asset.url}
                    />
                )}

                {asset.type === AssetType.Video && (
                    <video
                        controls
                        src={asset.url}
                    />
                )}
            </div>
        </div>
    );
}
