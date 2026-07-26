// src/components/Assets/AssetSearch.tsx
"use client";

interface Props {
    value: string;

    onChange(value: string): void;
}

export default function AssetSearch({ value, onChange }: Readonly<Props>) {
    return (
        <div className="asset-search">
            <input
                className="asset-search-input"
                type="search"
                placeholder="Buscar archivos..."
                value={value}
                onChange={event => onChange(event.target.value)}
            />
        </div>
    );
}
