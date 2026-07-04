"use client";

interface Props {
    value: string;

    onChange(value: string): void;
}

export default function AssetSearch({ value, onChange }: Readonly<Props>) {
    return (
        <input
            type="search"
            placeholder="Buscar..."
            value={value}
            onChange={e => onChange(e.target.value)}
        />
    );
}
