// src/components/Assets/AssetCard.tsx

"use client";

import { FileImage, FileVideo, Pencil, Play, Square, Trash2 } from "lucide-react";

import { resolveAlertAssetUrl } from "@/components/Alerts/resolveAlertAssetUrl";

import type { Asset } from "@/shared/models/Asset";
import AssetType from "@/shared/models/AssetType";

interface Props {
    asset: Asset;

    selected: boolean;

    playing: boolean;

    onClick(): void;

    onPlay(): void;

    onRename(): void;

    onDelete(): void;
}

export default function AssetCard({ asset, selected, playing, onClick, onPlay, onRename, onDelete }: Readonly<Props>) {
    function renderPreview() {
        switch (asset.type) {
            case AssetType.Image: {
                const src = resolveAlertAssetUrl(asset.path, "image");

                if (!src) {
                    return <FileImage size={22} />;
                }

                return (
                    <img
                        className="asset-card-preview"
                        src={src}
                        alt={asset.name}
                        loading="lazy"
                    />
                );
            }

            case AssetType.Audio:
                return (
                    <button
                        type="button"
                        className={`asset-card-audio-button ${playing ? "asset-card-audio-button--playing" : ""}`}
                        onClick={event => {
                            event.stopPropagation();

                            onPlay();
                        }}
                    >
                        {playing ? <Square size={22} /> : <Play size={22} />}
                    </button>
                );

            case AssetType.Video:
                return <FileVideo size={22} />;

            default:
                return null;
        }
    }

    return (
        <div
            className={["asset-card", selected && "asset-card--selected", playing && "asset-card--playing"]
                .filter(Boolean)
                .join(" ")}
        >
            <div
                className="asset-card-select"
                role="button"
                tabIndex={0}
                onClick={onClick}
                onKeyDown={event => {
                    if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();

                        onClick();
                    }
                }}
            >
                <div className={`asset-card-icon ${asset.type === AssetType.Image ? "asset-card-icon--image" : ""}`}>
                    {renderPreview()}
                </div>

                <div className="asset-card-content">
                    <div className="asset-card-info">
                        <strong title={asset.name}>{asset.name}</strong>

                        <small>{asset.mime}</small>
                    </div>

                    <span className="asset-card-size">{(asset.size / 1024).toFixed(1)} KB</span>
                </div>
            </div>

            <div className="asset-card-actions">
                <button
                    type="button"
                    className="asset-card-rename"
                    title={`Renombrar ${asset.name}`}
                    aria-label={`Renombrar ${asset.name}`}
                    onClick={event => {
                        event.stopPropagation();

                        onRename();
                    }}
                >
                    <Pencil size={16} />
                </button>

                <button
                    type="button"
                    className="asset-card-delete"
                    title={`Eliminar ${asset.name}`}
                    aria-label={`Eliminar ${asset.name}`}
                    onClick={event => {
                        event.stopPropagation();

                        onDelete();
                    }}
                >
                    <Trash2 size={16} />
                </button>
            </div>
        </div>
    );
}
