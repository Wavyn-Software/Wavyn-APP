"use client";

import useAssets from "@/hooks/useAssets";

interface Props {
    type: "image" | "audio" | "video";

    value: string;

    onChange(value: string): void;
}

export default function AssetSelector({
    type,

    value,

    onChange
}: Readonly<Props>) {
    const { assets } = useAssets();

    return (
        <select
            value={value}
            onChange={e => onChange(e.target.value)}
        >
            <option value="">Seleccionar...</option>

            {assets
                .filter(asset => asset.type === type)
                .map(asset => (
                    <option
                        key={asset.id}

                        value={asset.path}
                    >
                        {asset.name}
                    </option>
                ))}
        </select>
    );
}
