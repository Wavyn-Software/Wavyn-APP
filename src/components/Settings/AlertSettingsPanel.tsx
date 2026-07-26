// src/components/Settings/AlertSettingsPanel.tsx
"use client";

import AlertSection from "./AlertSection";
import VariablesList from "./VariablesList";

import { AlertDefinition } from "@/shared/alerts/AlertDefinition";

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
                settings={settings}
                onChange={onChange}
            />

            {alert.variables && alert.variables.length > 0 && <VariablesList variables={alert.variables} />}
        </div>
    );
}
