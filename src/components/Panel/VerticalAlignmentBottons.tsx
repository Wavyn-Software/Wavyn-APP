// src/components/Panel/VerticalAlignmentBottons.tsx

"use client";

import { AlignVerticalJustifyCenter, AlignVerticalJustifyEnd, AlignVerticalJustifyStart } from "lucide-react";

type AlignmentBottonsType = "top" | "center" | "bottom";

interface Props {
    value: AlignmentBottonsType;

    onChange(value: AlignmentBottonsType): void;
}

export default function AlignmentBottons({ value, onChange }: Readonly<Props>) {
    return (
        <div className="alignment-bottons">
            <button
                type="button"
                className={value === "top" ? "alignment-bottons__button--active" : ""}
                title="Alinear a la parte superior"
                aria-label="Alinear a la parte superior"
                onClick={() => onChange("top")}
            >
                <AlignVerticalJustifyStart size={15} />
            </button>

            <button
                type="button"
                className={value === "center" ? "alignment-bottons__button--active" : ""}
                title="Centrar"
                aria-label="Centrar"
                onClick={() => onChange("center")}
            >
                <AlignVerticalJustifyCenter size={15} />
            </button>

            <button
                type="button"
                className={value === "bottom" ? "alignment-bottons__button--active" : ""}
                title="Alinear a la parte inferior"
                aria-label="Alinear a la parte inferior"
                onClick={() => onChange("bottom")}
            >
                <AlignVerticalJustifyEnd size={15} />
            </button>
        </div>
    );
}
