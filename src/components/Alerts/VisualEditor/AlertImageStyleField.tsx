// src/components/Alerts/VisualEditor/AlertImageStyleField.tsx

"use client";

import { AlignmentField, NumberField, VisibilitySwitch } from "@/components/Panel/Fields";
import PanelSection from "@/components/Panel/PanelSection";

import type { AlertImageStyle } from "@/shared/models/AlertVisualSettings";

interface Props {
    value: AlertImageStyle;
    defaultValue: AlertImageStyle;
    onChange(value: AlertImageStyle): void;
}

export default function AlertImageStyleField({ value, defaultValue, onChange }: Readonly<Props>) {
    function bind<K extends "maxWidth" | "maxHeight" | "align">(key: K) {
        return {
            value: value[key],
            defaultValue: defaultValue[key],
            onChange: (next: AlertImageStyle[K]) => onChange({ ...value, [key]: next })
        };
    }

    return (
        <PanelSection
            title="Imagen"
            muted={!value.visible}
            actions={
                <VisibilitySwitch
                    visible={value.visible}
                    onChange={visible => onChange({ ...value, visible })}
                />
            }
        >
            <div className="panel-row">
                <NumberField
                    label="Ancho máximo"
                    unit="px"
                    min={1}
                    step={10}
                    {...bind("maxWidth")}
                />

                <NumberField
                    label="Alto máximo"
                    unit="px"
                    min={1}
                    step={10}
                    {...bind("maxHeight")}
                />

                <AlignmentField {...bind("align")} />
            </div>
        </PanelSection>
    );
}
