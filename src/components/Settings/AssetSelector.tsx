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
            onChange={e => {
                if (e.target.value === "__upload__") {
                    // más adelante abriremos el selector

                    return;
                }

                onChange(e.target.value);
            }}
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

            <option value="__upload__">+ Subir archivo...</option>
        </select>
    );
}
