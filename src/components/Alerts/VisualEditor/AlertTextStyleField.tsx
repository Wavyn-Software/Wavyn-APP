// src/components/Alerts/VisualEditor/AlertTextStyleField.tsx

"use client";

import FontStyleField from "@/components/Panel/FontStyleField";

import type { AlertTextStyle } from "@/shared/models/AlertVisualSettings";

interface Props {
    title: string;
    value: AlertTextStyle;
    defaultValue: AlertTextStyle;
    onChange(value: AlertTextStyle): void;
}

export default function AlertTextStyleField({ title, value, defaultValue, onChange }: Readonly<Props>) {
    return (
        <FontStyleField
            title={title}
            value={value}
            defaultValue={defaultValue}
            colorKey="color"
            showAlign
            showVisibility
            onChange={values => onChange({ ...value, ...values })}
        />
    );
}
