// src/components/Assets/AssetPreview.tsx

import { Play, Square } from "lucide-react";

import { t } from "@wavyn/core/i18n";
import StableLabel from "@wavyn/core/components/ui/StableLabel";
import AudioProgress from "@/components/Assets/AudioProgress";
import type { Asset } from "@/shared/models/Asset";
import AssetType from "@/shared/models/AssetType";

interface Props {
    asset: Asset | null;

    playing: boolean;

    ended: boolean;

    getCurrentTime: () => number;

    onPlay(): void;
}

export default function AssetPreview({ asset, playing, ended, getCurrentTime, onPlay }: Readonly<Props>) {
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
                            <StableLabel
                                icon={playing ? <Square size={18} /> : <Play size={18} />}
                                options={[t("app.assetPreview.play"), t("app.assetPreview.stop")]}
                                current={playing ? 1 : 0}
                            />
                        </button>

                        <AudioProgress
                            path={asset.path}
                            playing={playing}
                            ended={ended}
                            getCurrentTime={getCurrentTime}
                        />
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
