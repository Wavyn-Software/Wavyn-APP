// src/components/Settings/AlertSettingsPanel.tsx
"use client";

import AlertSection from "./AlertSection";

import type { AlertDefinition } from "@/shared/alerts/AlertDefinition";

interface Props {
    alert: AlertDefinition;

    settings: Record<string, string>;

    onChange(key: string, value: string): void;
}

export default function AlertSettingsPanel({ alert, settings, onChange }: Readonly<Props>) {
    return (
        <div className="alert-settings">
            <AlertSection
                section={alert.settings}
                variables={alert.variables ?? []}
                settings={settings}
                onChange={onChange}
            />
        </div>
    );
}
