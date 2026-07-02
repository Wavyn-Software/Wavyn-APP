"use client";

interface Props {
    type: "image" | "audio" | "video";

    onUploaded(): void;
}

export default function UploadAsset({
    type,

    onUploaded
}: Readonly<Props>) {
    return (
        <input
            hidden

            type="file"

            accept={type === "image" ? "image/*" : type === "audio" ? "audio/*" : "video/*"}

            onChange={() => {
                onUploaded();
            }}
        />
    );
}
