"use client";

import AlertRegistry from "@/shared/alerts/AlertRegistry";
import AlertSection from "./AlertSection";
import VariablesList from "./VariablesList";

interface Props {
    settings: Record<string, string>;

    onChange(
        key: string,

        value: string
    ): void;
}

export default function AlertSettingsPanel({
    settings,

    onChange
}: Readonly<Props>) {
    return (
        <>
            {AlertRegistry.map(alert => (
                <>
                    <AlertSection
                        key={alert.id}
                        section={alert.settings}
                        settings={settings}
                        onChange={onChange}
                    />
                    <VariablesList variables={alert.variables ?? []} />
                </>
            ))}
        </>
    );
}
