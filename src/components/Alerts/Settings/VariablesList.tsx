// src/components/Alerts/Settings/VariablesList.tsx

import { Braces } from "lucide-react";

import { t } from "@wavyn/core/i18n";
import type { AlertVariable } from "@/shared/alerts/AlertVariable";

interface Props {
    variables: AlertVariable[];
}

export default function VariablesList({ variables }: Readonly<Props>) {
    if (variables.length === 0) {
        return null;
    }

    return (
        <div className="variables-list">
            <div className="variables-list-header">
                <div className="variables-list-title">
                    <Braces size={14} />

                    <span>{t("app.variablesList.availableVariables")}</span>
                </div>

                <span className="variables-list-count">{variables.length}</span>
            </div>

            <div className="variables-list-items">
                {variables.map(variable => (
                    <div
                        key={variable.name}
                        className="variables-list-item"
                    >
                        <code>
                            {"{"}
                            {variable.name}
                            {"}"}
                        </code>

                        <span>{variable.description}</span>
                    </div>
                ))}
            </div>
        </div>
    );
}
