// src/components/Assets/AssetSelector.tsx
"use client";

import { useMemo, useRef, useState } from "react";

import AssetGrid from "@/components/Assets/AssetGrid";
import AssetPreview from "@/components/Assets/AssetPreview";
import AssetSearch from "@/components/Assets/AssetSearch";
import UploadAsset, { type UploadAssetRef } from "@/components/Assets/UploadAsset";

import ConfirmModal from "@/components/Modal/ConfirmModal";

import useAssets from "@/hooks/useAssets";

import type { Asset } from "@/shared/models/Asset";
import type AssetType from "@/shared/models/AssetType";

interface Props {
    type: AssetType;

    value: string;

    onChange(value: string): void;
}

export default function AssetSelector({ type, value, onChange }: Readonly<Props>) {
    const { assets, reload } = useAssets();

    const [search, setSearch] = useState("");

    const [deleteAsset, setDeleteAsset] = useState<Asset | null>(null);

    const [deleting, setDeleting] = useState(false);

    const upload = useRef<UploadAssetRef>(null);

    const selected = useMemo(() => assets.find(asset => asset.path === value) ?? null, [assets, value]);

    const filtered = useMemo(() => {
        return assets
            .filter(asset => asset.type === type)
            .filter(asset => asset.name.toLowerCase().includes(search.toLowerCase()))
            .sort((a, b) => a.name.localeCompare(b.name));
    }, [assets, search, type]);

    async function removeAsset() {
        if (!deleteAsset) {
            return;
        }

        setDeleting(true);

        try {
            const response = await fetch(`/api/assets/delete/${deleteAsset.id}`, {
                method: "DELETE"
            });

            if (!response.ok) {
                throw new Error("No se pudo eliminar el archivo.");
            }

            if (value === deleteAsset.path) {
                onChange("");
            }

            setDeleteAsset(null);

            await reload();
        } catch (error) {
            console.error("Error eliminando asset:", error);
        } finally {
            setDeleting(false);
        }
    }

    return (
        <div className="asset-selector">
            <div className="asset-selector-toolbar">
                <AssetSearch
                    value={search}
                    onChange={setSearch}
                />

                <button
                    type="button"
                    className="asset-selector-upload"
                    onClick={() => upload.current?.open()}
                >
                    + Subir archivo
                </button>
            </div>

            <AssetGrid
                assets={filtered}
                value={value}
                onChange={onChange}
                onDelete={setDeleteAsset}
            />

            {filtered.length === 0 && <div className="asset-selector-empty">No se encontraron archivos.</div>}

            <AssetPreview asset={selected} />

            <UploadAsset
                ref={upload}
                type={type}
                onUploaded={reload}
            />

            <ConfirmModal
                open={deleteAsset !== null}
                title="Eliminar archivo"
                message={
                    deleteAsset ? `¿Seguro que quieres eliminar "${deleteAsset.name}"? Esta acción no se puede deshacer.` : ""
                }
                confirmText="Eliminar"
                loading={deleting}
                onCancel={() => {
                    if (!deleting) {
                        setDeleteAsset(null);
                    }
                }}
                onConfirm={removeAsset}
            />
        </div>
    );
}
