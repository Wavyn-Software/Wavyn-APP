// src/components/Event/EventAlignment.tsx

"use client";

import { AlignCenter, AlignLeft, AlignRight } from "lucide-react";

import type { EventAlignment as EventAlignmentType } from "@/shared/models/EventOverlaySettings";

interface Props {
    value: EventAlignmentType;

    onChange(value: EventAlignmentType): void;
}

export default function EventAlignment({ value, onChange }: Readonly<Props>) {
    return (
        <div className="event-panel-alignment">
            <button
                type="button"
                className={value === "left" ? "event-panel-alignment__button--active" : ""}
                title="Alinear a la izquierda"
                aria-label="Alinear a la izquierda"
                onClick={() => onChange("left")}
            >
                <AlignLeft size={15} />
            </button>

            <button
                type="button"
                className={value === "center" ? "event-panel-alignment__button--active" : ""}
                title="Centrar"
                aria-label="Centrar"
                onClick={() => onChange("center")}
            >
                <AlignCenter size={15} />
            </button>

            <button
                type="button"
                className={value === "right" ? "event-panel-alignment__button--active" : ""}
                title="Alinear a la derecha"
                aria-label="Alinear a la derecha"
                onClick={() => onChange("right")}
            >
                <AlignRight size={15} />
            </button>
        </div>
    );
}
