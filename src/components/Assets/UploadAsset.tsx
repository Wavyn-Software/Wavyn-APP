// src/components/Assets/UploadAsset.tsx
import { forwardRef, useImperativeHandle, useRef } from "react";

import { useToast } from "@wavyn/core/toast/ToastContext";

import { t } from "@wavyn/core/i18n";
import AssetType from "@/shared/models/AssetType";

export interface UploadAssetRef {
    open(): void;
}

interface Props {
    type: AssetType;

    onUploaded(): void;
}

const UploadAsset = forwardRef<UploadAssetRef, Props>(({ type, onUploaded }, ref) => {
    const toast = useToast();

    const input = useRef<HTMLInputElement>(null);

    useImperativeHandle(ref, () => ({
        open() {
            input.current?.click();
        }
    }));

    async function upload(file: File) {
        const form = new FormData();

        form.append("file", file);

        form.append("type", type);

        try {
            const response = await fetch("/api/assets/upload", {
                method: "POST",

                body: form
            });

            if (!response.ok) {
                const data = (await response.json().catch(() => null)) as { error?: string } | null;

                throw new Error(data?.error ?? t("app.uploadAsset.couldntUploadTheFile"));
            }

            onUploaded();
        } catch (error) {
            console.error("Error subiendo asset:", error);

            toast.error({
                title: t("app.uploadAsset.couldntUploadTheFile2"),
                message: error instanceof Error ? error.message : undefined
            });
        }
    }

    return (
        <input
            ref={input}
            hidden
            type="file"
            accept={type === AssetType.Image ? "image/*" : type === AssetType.Audio ? "audio/*" : "video/*"}
            onChange={async e => {
                const file = e.target.files?.[0];

                if (!file) return;

                await upload(file);

                e.target.value = "";
            }}
        />
    );
});

UploadAsset.displayName = "UploadAsset";

export default UploadAsset;
