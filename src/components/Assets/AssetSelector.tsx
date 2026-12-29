// src/components/Assets/AssetSelector.tsx

import { t } from "@wavyn/core/i18n";
import { useMemo, useRef, useState } from "react";

import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, Upload, X } from "lucide-react";

import AssetGrid from "@/components/Assets/AssetGrid";
import AssetPreview from "@/components/Assets/AssetPreview";
import AssetSearch from "@/components/Assets/AssetSearch";
import UploadAsset, { type UploadAssetRef } from "@/components/Assets/UploadAsset";

import ConfirmModal from "@wavyn/core/components/ui/ConfirmModal";
import RenameAssetModal from "@/components/Assets/RenameAssetModal";
import Skeleton from "@wavyn/core/components/ui/Skeleton";

import { useToast } from "@wavyn/core/toast/ToastContext";

import useAssets from "@/hooks/useAssets";
import { apiRequest } from "@wavyn/core/lib/api";
import useAudioPreview from "@/hooks/useAudioPreview";

import type { Asset } from "@/shared/models/Asset";
import type AssetType from "@/shared/models/AssetType";

interface Props {
    type: AssetType;

    value: string;

    onChange(value: string): void;
}

const ITEMS_PER_PAGE = 10;

export default function AssetSelector({ type, value, onChange }: Readonly<Props>) {
    const toast = useToast();

    const { assets, loading, reload } = useAssets();

    const { playing, progress, formattedCurrentTime, formattedDuration, play, stop } = useAudioPreview();

    const [search, setSearch] = useState("");

    const [requestedPage, setPage] = useState(1);

    const [deleteAsset, setDeleteAsset] = useState<Asset | null>(null);

    const [renameAsset, setRenameAsset] = useState<Asset | null>(null);

    const [deleting, setDeleting] = useState(false);

    const [renaming, setRenaming] = useState(false);

    const upload = useRef<UploadAssetRef>(null);

    const selected = useMemo(() => assets.find(asset => asset.path === value) ?? null, [assets, value]);

    const filtered = useMemo(() => {
        return assets
            .filter(asset => asset.type === type)
            .filter(asset => asset.name.toLowerCase().includes(search.toLowerCase()))
            .sort((a, b) => a.name.localeCompare(b.name));
    }, [assets, search, type]);

    const totalPages = Math.max(1, Math.ceil(filtered.length / ITEMS_PER_PAGE));
    // Al borrar archivos puede haber menos páginas que antes.
    const page = Math.min(requestedPage, totalPages);

    const paginatedAssets = useMemo(() => {
        const start = (page - 1) * ITEMS_PER_PAGE;

        return filtered.slice(start, start + ITEMS_PER_PAGE);
    }, [filtered, page]);

    function goToPage(value: number) {
        setPage(Math.min(Math.max(1, value), totalPages));
    }

    async function rename(name: string) {
        if (!renameAsset) {
            return;
        }

        setRenaming(true);

        try {
            await apiRequest(`/api/assets/rename/${renameAsset.id}`, {
                method: "PATCH",
                body: { name },
                fallbackError: t("app.assetSelector.couldntRenameTheFile")
            });

            setRenameAsset(null);

            await reload();
        } catch (error) {
            console.error("Error renombrando asset:", error);

            toast.error({
                title: t("app.assetSelector.couldntRenameTheFile2"),
                message: error instanceof Error ? error.message : undefined
            });
        } finally {
            setRenaming(false);
        }
    }

    async function removeAsset() {
        if (!deleteAsset) {
            return;
        }

        setDeleting(true);

        try {
            await apiRequest(`/api/assets/delete/${deleteAsset.id}`, {
                method: "DELETE",
                fallbackError: t("app.assetSelector.couldntDeleteTheFile")
            });

            if (value === deleteAsset.path) {
                onChange("");
            }

            if (playing === deleteAsset.path) {
                stop();
            }

            setDeleteAsset(null);

            await reload();
        } catch (error) {
            console.error("Error eliminando asset:", error);

            toast.error({
                title: t("app.assetSelector.couldntDeleteTheFile2"),
                message: error instanceof Error ? error.message : undefined
            });
        } finally {
            setDeleting(false);
        }
    }

    return (
        <div className="asset-selector">
            <div className="asset-selector-toolbar">
                <AssetSearch
                    value={search}
                    onChange={value => {
                        setSearch(value);
                        setPage(1);
                    }}
                />

                <button
                    type="button"
                    className="asset-selector-upload"
                    onClick={() => upload.current?.open()}
                >
                    <Upload size={14} />
                    <span>{t("app.assetSelector.uploadFile")}</span>
                </button>
            </div>

            {filtered.length > 0 && (
                <div className="asset-selector-pagination">
                    <span className="asset-selector-pagination-info">{t("app.assets.files", { count: filtered.length })}</span>

                    <div className="asset-selector-pagination-controls">
                        <button
                            type="button"
                            title={t("pagination.first")}
                            disabled={page <= 1}
                            onClick={() => goToPage(1)}
                        >
                            <ChevronsLeft size={14} />
                        </button>

                        <button
                            type="button"
                            title={t("pagination.previous")}
                            disabled={page <= 1}
                            onClick={() => goToPage(page - 1)}
                        >
                            <ChevronLeft size={14} />
                        </button>

                        <span>
                            {page} / {totalPages}
                        </span>

                        <button
                            type="button"
                            title={t("pagination.next")}
                            disabled={page >= totalPages}
                            onClick={() => goToPage(page + 1)}
                        >
                            <ChevronRight size={14} />
                        </button>

                        <button
                            type="button"
                            title={t("pagination.last")}
                            disabled={page >= totalPages}
                            onClick={() => goToPage(totalPages)}
                        >
                            <ChevronsRight size={14} />
                        </button>
                    </div>
                </div>
            )}

            {loading && (
                <div
                    className="asset-grid"
                    role="status"
                    aria-label={t("app.assetSelector.loadingFiles")}
                >
                    {Array.from({ length: 6 }, (_, index) => (
                        <Skeleton
                            key={index}
                            height={70}
                        />
                    ))}
                </div>
            )}

            <AssetGrid
                assets={paginatedAssets}
                value={value}
                playing={playing}
                onPlay={play}
                onChange={onChange}
                onRename={setRenameAsset}
                onDelete={setDeleteAsset}
            />

            {!loading && filtered.length === 0 && (
                <div className="asset-selector-empty">{t("app.assetSelector.noFilesFound")}</div>
            )}

            {selected && (
                <div className="asset-selector-selected">
                    <AssetPreview
                        asset={selected}
                        playing={playing === selected.path}
                        progress={progress}
                        currentTime={formattedCurrentTime}
                        duration={formattedDuration}
                        onPlay={() => play(selected.path)}
                    />

                    <button
                        type="button"
                        className="asset-selector-clear"
                        title={t("app.assetSelector.removeSelectedFile")}
                        onClick={() => {
                            stop();

                            onChange("");
                        }}
                    >
                        <X size={13} />
                        {t("app.assetSelector.clearSelection")}
                    </button>
                </div>
            )}

            <UploadAsset
                ref={upload}
                type={type}
                onUploaded={reload}
            />

            <RenameAssetModal
                open={renameAsset !== null}
                value={renameAsset?.name ?? ""}
                loading={renaming}
                onCancel={() => {
                    if (!renaming) {
                        setRenameAsset(null);
                    }
                }}
                onConfirm={rename}
            />

            <ConfirmModal
                open={deleteAsset !== null}
                title={t("app.assetSelector.deleteFile")}
                message={deleteAsset ? t("app.assetSelector.areYouSureYouWantTo", { name: deleteAsset.name }) : ""}
                confirmText={t("common.delete")}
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
