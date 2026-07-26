// src/components/Settings/VariablesList.tsx

import { AlertVariable } from "@/shared/alerts/AlertVariable";

interface Props {
    variables: AlertVariable[];
}

export default function VariablesList({ variables }: Readonly<Props>) {
    return (
        <div className="variables-list">
            <div className="variables-list-header">Variables disponibles</div>

            <div className="variables-list-items">
                {variables.map(variable => (
                    <div
                        className="variables-list-item"
                        key={variable.name}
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
