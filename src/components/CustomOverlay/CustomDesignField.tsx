// src/components/CustomOverlay/CustomDesignField.tsx

import { t } from "@wavyn/core/i18n";
import { Copy, Plus, Trash2 } from "lucide-react";
import { useState } from "react";

import { PanelField } from "@wavyn/core/components/Panel/Fields";
import ConfirmModal from "@wavyn/core/components/ui/ConfirmModal";
import Select from "@wavyn/core/components/ui/Select";

import {
    addDesign,
    type CustomDesign,
    type CustomDesigns,
    type CustomDesignsChange,
    getDesignName,
    getDesigns,
    removeDesign,
    renameDesign,
    selectDesign
} from "@/shared/models/customDesigns";

import { DESIGN_ICONS } from "@/lib/selectIcons";

interface Props {
    custom: CustomDesigns;
    /** Si se usa un diseño personalizado; si no, el predeterminado. */
    enabled: boolean;
    onChange: (change: CustomDesignsChange, enabled: boolean) => void;
}

/** El diseño predeterminado en el selector: no puede coincidir con el id de un diseño guardado. */
const STANDARD = "@standard";

const MAX_NAME = 60;

/** El diseño en uso, el predeterminado o uno personalizado: elegirlo, crear, duplicar, cambiar el nombre y borrar. */
export default function CustomDesignField({ custom, enabled, onChange }: Readonly<Props>) {
    const [removing, setRemoving] = useState(false);

    const { designs, current } = getDesigns(custom);

    const label = (design: CustomDesign) => getDesignName(design, designs);

    function add(design: Omit<CustomDesign, "id">) {
        onChange(addDesign(custom, { ...design, id: crypto.randomUUID() }), true);
    }

    function create() {
        const { name, html, css, js } = current;

        // El primer diseño aún está vacío: se empieza por él, en vez de dejarlo sin usar.
        if (!enabled && designs.length === 1 && !(name || html || css || js)) onChange({}, true);
        else add({ name: "", html: "", css: "", js: "" });
    }

    return (
        <div
            className="panel-row"
            data-tutorial="design"
        >
            <PanelField label={t("app.customDesigns.designInUse")}>
                <Select
                    label={t("app.customDesigns.designInUse")}
                    value={enabled ? current.id : STANDARD}
                    options={[
                        { value: STANDARD, label: t("app.customDesigns.standard"), icon: DESIGN_ICONS.standard },
                        ...designs.map(design => ({ value: design.id, label: label(design), icon: DESIGN_ICONS.custom }))
                    ]}
                    onChange={id => (id === STANDARD ? onChange({}, false) : onChange(selectDesign(custom, id), true))}
                />
            </PanelField>

            <PanelField label={t("kickRewardsSection.name")}>
                <input
                    className="panel-input"
                    type="text"
                    value={enabled ? current.name : ""}
                    maxLength={MAX_NAME}
                    placeholder={enabled ? label({ ...current, name: "" }) : t("app.customDesigns.standard")}
                    disabled={!enabled}
                    onChange={event => onChange(renameDesign(custom, event.target.value), true)}
                />
            </PanelField>

            <div className="setting-variant-field-actions">
                <button
                    type="button"
                    className="panel-button"
                    onClick={create}
                >
                    <Plus size={16} />
                    <span>{t("app.customDesigns.new")}</span>
                </button>

                <button
                    type="button"
                    className="panel-button"
                    disabled={!enabled}
                    onClick={() =>
                        add({ ...current, name: t("app.customDesigns.copyOf", { name: label(current) }).slice(0, MAX_NAME) })
                    }
                >
                    <Copy size={16} />
                    <span>{t("app.settingVariantField.duplicate")}</span>
                </button>

                <button
                    type="button"
                    className="panel-button panel-button--danger"
                    disabled={!enabled || designs.length === 1}
                    onClick={() => setRemoving(true)}
                >
                    <Trash2 size={16} />
                    <span>{t("common.delete")}</span>
                </button>
            </div>

            <ConfirmModal
                open={removing}
                title={t("app.customDesigns.deleteDesign")}
                message={t("app.customDesigns.deleteQuestion", { name: label(current) })}
                onConfirm={() => {
                    setRemoving(false);
                    onChange(removeDesign(custom), true);
                }}
                onCancel={() => setRemoving(false)}
            />
        </div>
    );
}
