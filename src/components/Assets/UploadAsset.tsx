// src/components/Assets/UploadAsset.tsx
"use client";

import { forwardRef, useImperativeHandle, useRef } from "react";

import AssetType from "@/shared/models/AssetType";

export interface UploadAssetRef {
    open(): void;
}

interface Props {
    type: AssetType;

    onUploaded(): void;
}

const UploadAsset = forwardRef<UploadAssetRef, Props>(({ type, onUploaded }, ref) => {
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

        await fetch("/api/assets/upload", {
            method: "POST",

            body: form
        });

        onUploaded();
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
