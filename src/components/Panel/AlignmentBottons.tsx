// src/components/Event/AlignmentBottons.tsx

"use client";

import { AlignCenter, AlignLeft, AlignRight } from "lucide-react";

import type { AlignmentBottons as AlignmentBottonsType } from "@/shared/models/EventOverlaySettings";

interface Props {
    value: AlignmentBottonsType;

    onChange(value: AlignmentBottonsType): void;
}

export default function AlignmentBottons({ value, onChange }: Readonly<Props>) {
    return (
        <div className="alignment-bottons">
            <button
                type="button"
                className={value === "left" ? "alignment-bottons__button--active" : ""}
                title="Alinear a la izquierda"
                aria-label="Alinear a la izquierda"
                onClick={() => onChange("left")}
            >
                <AlignLeft size={15} />
            </button>

            <button
                type="button"
                className={value === "center" ? "alignment-bottons__button--active" : ""}
                title="Centrar"
                aria-label="Centrar"
                onClick={() => onChange("center")}
            >
                <AlignCenter size={15} />
            </button>

            <button
                type="button"
                className={value === "right" ? "alignment-bottons__button--active" : ""}
                title="Alinear a la derecha"
                aria-label="Alinear a la derecha"
                onClick={() => onChange("right")}
            >
                <AlignRight size={15} />
            </button>
        </div>
    );
}
