"use client";
import { useMemo, useState, useRef } from "react";

import AssetSearch from "@/components/Assets/AssetSearch";
import AssetPreview from "@/components/Assets/AssetPreview";

import useAssets from "@/hooks/useAssets";

import AssetType from "@/shared/models/AssetType";

import AssetGrid from "@/components/Assets/AssetGrid";
import UploadAsset, { UploadAssetRef } from "@/components/Assets/UploadAsset";

interface Props {
    type: AssetType;

    value: string;

    onChange(value: string): void;
}

export default function AssetSelector({ type, value, onChange }: Readonly<Props>) {
    const { assets, reload } = useAssets();
    const [search, setSearch] = useState("");

    const upload = useRef<UploadAssetRef>(null);

    const selected = assets.find(asset => asset.path === value);

    const ordered = [...assets].sort((a, b) => a.name.localeCompare(b.name));
    const filtered = useMemo(
        () => ordered.filter(asset => asset.type === type && asset.name.toLowerCase().includes(search.toLowerCase())),
        [ordered, search, type]
    );

    return (
        <>
            <AssetGrid
                assets={filtered}
                value={value}
                onChange={onChange}
            />

            <button
                type="button"
                onClick={() => upload.current?.open()}
            >
                Subir archivo
            </button>

            <AssetSearch
                value={search}
                onChange={setSearch}
            />

            <AssetPreview asset={selected ?? null} />

            {selected && (
                <>
                    {selected.type === AssetType.Image && (
                        <img
                            src={selected.url}
                            alt={selected.name}
                            width={200}
                        />
                    )}

                    {selected.type === AssetType.Audio && (
                        <audio
                            controls
                            src={selected.url}
                        />
                    )}

                    {selected.type === AssetType.Video && (
                        <video
                            controls
                            width={200}
                            src={selected.url}
                        />
                    )}
                </>
            )}

            <UploadAsset
                ref={upload}
                type={type}
                onUploaded={() => {
                    reload();
                }}
            />
        </>
    );
}
