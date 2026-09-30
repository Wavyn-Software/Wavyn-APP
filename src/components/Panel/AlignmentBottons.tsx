// src/components/Panel/AlignmentBottons.tsx

"use client";

import {
    AlignCenter,
    AlignHorizontalJustifyCenter,
    AlignHorizontalJustifyEnd,
    AlignHorizontalJustifyStart,
    AlignLeft,
    AlignRight
} from "lucide-react";

type AlignmentBottonsType = "left" | "center" | "right";

interface Props {
    value: AlignmentBottonsType;

    isTextAlign?: boolean;

    onChange(value: AlignmentBottonsType): void;
}

export default function AlignmentBottons({ value, onChange, isTextAlign = false }: Readonly<Props>) {
    return (
        <div className="alignment-bottons">
            <button
                type="button"
                className={value === "left" ? "alignment-bottons__button--active" : ""}
                title="Alinear a la izquierda"
                aria-label="Alinear a la izquierda"
                onClick={() => onChange("left")}
            >
                {isTextAlign ? <AlignLeft size={15} /> : <AlignHorizontalJustifyStart size={15} />}
            </button>

            <button
                type="button"
                className={value === "center" ? "alignment-bottons__button--active" : ""}
                title="Centrar"
                aria-label="Centrar"
                onClick={() => onChange("center")}
            >
                {isTextAlign ? <AlignCenter size={15} /> : <AlignHorizontalJustifyCenter size={15} />}
            </button>

            <button
                type="button"
                className={value === "right" ? "alignment-bottons__button--active" : ""}
                title="Alinear a la derecha"
                aria-label="Alinear a la derecha"
                onClick={() => onChange("right")}
            >
                {isTextAlign ? <AlignRight size={15} /> : <AlignHorizontalJustifyEnd size={15} />}
            </button>
        </div>
    );
}
