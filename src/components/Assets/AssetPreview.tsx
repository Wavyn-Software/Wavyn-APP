// src/components/Assets/AssetPreview.tsx

import { Play, Square } from "lucide-react";

import { t } from "@wavyn/core/i18n";
import type { Asset } from "@/shared/models/Asset";
import AssetType from "@/shared/models/AssetType";

interface Props {
    asset: Asset | null;

    playing: boolean;

    progress: number;

    currentTime: string;

    duration: string;

    onPlay(): void;
}

export default function AssetPreview({ asset, playing, progress, currentTime, duration, onPlay }: Readonly<Props>) {
    if (!asset) {
        return null;
    }

    return (
        <div className="asset-preview">
            <div className="asset-preview-header">
                <span>{t("app.assetPreview.selected")}</span>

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
                    <div className="asset-preview-audio">
                        <button
                            type="button"
                            className={`asset-preview-audio-button ${playing ? "asset-preview-audio-button--playing" : ""}`}
                            onClick={onPlay}
                        >
                            {playing ? (
                                <>
                                    <Square size={18} />
                                    {t("app.assetPreview.stop")}
                                </>
                            ) : (
                                <>
                                    <Play size={18} />
                                    {t("app.assetPreview.play")}
                                </>
                            )}
                        </button>

                        <div className="asset-preview-progress">
                            <div
                                className="asset-preview-progress-bar"
                                style={{
                                    width: `${playing ? progress : 0}%`
                                }}
                            />
                        </div>

                        <div className="asset-preview-progress-info">
                            <span>{currentTime}</span>
                            <span>{duration}</span>
                        </div>
                    </div>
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
