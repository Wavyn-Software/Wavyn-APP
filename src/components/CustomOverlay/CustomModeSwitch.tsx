// src/components/CustomOverlay/CustomModeSwitch.tsx

"use client";

import { Switch } from "@/components/Panel/Fields";

export default function CustomModeSwitch({
    checked,
    onChange
}: Readonly<{ checked: boolean; onChange: (checked: boolean) => void }>) {
    return (
        <div className="panel-callout panel-callout--switch">
            <div>
                <strong>Usar diseño personalizado</strong>
                <span>
                    {checked
                        ? "Este código reemplaza el diseño visual predeterminado."
                        : "Puedes editar y guardar el código; se usará cuando actives el diseño personalizado."}
                </span>
            </div>

            <Switch
                checked={checked}
                onChange={onChange}
            />
        </div>
    );
}
