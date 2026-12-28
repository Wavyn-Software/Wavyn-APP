// src/components/CustomOverlay/CustomModeSwitch.tsx

import { Switch } from "@wavyn/core/components/Panel/Fields";

import { t } from "@wavyn/core/i18n";

export default function CustomModeSwitch({
    checked,
    onChange
}: Readonly<{ checked: boolean; onChange: (checked: boolean) => void }>) {
    return (
        <div className="panel-callout panel-callout--switch">
            <div>
                <strong>{t("app.customModeSwitch.useCustomDesign")}</strong>
                <span>
                    {checked
                        ? t("app.customModeSwitch.thisCodeReplacesTheDefaultVisual")
                        : t("app.customModeSwitch.youCanEditAndSaveThe")}
                </span>
            </div>

            <Switch
                checked={checked}
                onChange={onChange}
            />
        </div>
    );
}
