// src/components/Icons/SimpleIconComponent.tsx

"use client";

import type { SimpleIcon as SimpleIconData } from "simple-icons";

interface Props {
    icon: SimpleIconData;

    size?: number;

    color?: string;
}

export default function SimpleIconComponent({ icon, size = 16, color }: Readonly<Props>) {
    if (color && !/^#([0-9A-Fa-f]{6}|[0-9A-Fa-f]{3})$/.test(color)) {
        throw new Error(`Invalid color format: ${color}`);
    }

    const colorParsed = `#${(color ?? icon.hex).replace(/^#/, "")}`;

    return (
        <svg
            width={size}
            height={size}
            viewBox="0 0 24 24"
            role="img"
            aria-hidden="true"
            fill={colorParsed}
        >
            <path d={icon.path} />
        </svg>
    );
}
