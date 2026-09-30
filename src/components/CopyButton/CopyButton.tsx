// src/components/CopyButton/CopyButton.tsx
"use client";

import { Check, Copy } from "lucide-react";
import { useState } from "react";

interface Props {
    value: string;

    children?: React.ReactNode;

    className?: string;
}

export default function CopyButton({ value, children = "Copiar", className }: Readonly<Props>) {
    const [copied, setCopied] = useState(false);

    async function copy() {
        await navigator.clipboard.writeText(value);

        setCopied(true);

        window.setTimeout(() => {
            setCopied(false);
        }, 2000);
    }

    return (
        <button
            type="button"
            className={`copy-button ${className ?? ""}`}
            onClick={() => void copy()}
        >
            {copied ? (
                <>
                    <Check size={16} />
                    Copiado
                </>
            ) : (
                <>
                    <Copy size={16} />
                    {children}
                </>
            )}
        </button>
    );
}
