// src/components/Assets/AssetCard.tsx
"use client";

import { FileAudio, FileImage, FileVideo, Trash2 } from "lucide-react";

import type { Asset } from "@/shared/models/Asset";
import AssetType from "@/shared/models/AssetType";

interface Props {
    asset: Asset;

    selected: boolean;

    onClick(): void;

    onDelete(): void;
}

export default function AssetCard({ asset, selected, onClick, onDelete }: Readonly<Props>) {
    function renderIcon() {
        switch (asset.type) {
            case AssetType.Image:
                return <FileImage size={22} />;

            case AssetType.Audio:
                return <FileAudio size={22} />;

            case AssetType.Video:
                return <FileVideo size={22} />;

            default:
                return null;
        }
    }

    return (
        <div className={`asset-card ${selected ? "asset-card--selected" : ""}`}>
            <button
                type="button"
                className="asset-card-select"
                onClick={onClick}
            >
                <div className="asset-card-icon">{renderIcon()}</div>

                <div className="asset-card-info">
                    <strong title={asset.name}>{asset.name}</strong>

                    <small>{asset.mime}</small>
                </div>

                <span className="asset-card-size">{(asset.size / 1024).toFixed(1)} KB</span>
            </button>

            <button
                type="button"
                className="asset-card-delete"
                title={`Eliminar ${asset.name}`}
                aria-label={`Eliminar ${asset.name}`}
                onClick={onDelete}
            >
                <Trash2 size={17} />
            </button>
        </div>
    );
}
