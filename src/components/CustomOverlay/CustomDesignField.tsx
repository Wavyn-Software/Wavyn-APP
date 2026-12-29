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
    getDesigns,
    removeDesign,
    renameDesign,
    selectDesign
} from "@/shared/models/customDesigns";

interface Props {
    custom: CustomDesigns;
    onChange: (change: CustomDesignsChange) => void;
}

const MAX_NAME = 60;

/** Los diseños guardados de un código personalizado: elegir el que se usa, crear, duplicar, cambiar el nombre y borrar. */
export default function CustomDesignField({ custom, onChange }: Readonly<Props>) {
    const [removing, setRemoving] = useState(false);

    const { designs, current } = getDesigns(custom);

    const label = (design: CustomDesign) =>
        design.name.trim() || t("app.customDesigns.design", { number: designs.findIndex(({ id }) => id === design.id) + 1 });

    function add(design: Omit<CustomDesign, "id">) {
        onChange(addDesign(custom, { ...design, id: crypto.randomUUID() }));
    }

    return (
        <div className="panel-row">
            <PanelField label={t("app.customDesigns.designInUse")}>
                <Select
                    value={current.id}
                    options={designs.map(design => ({ value: design.id, label: label(design) }))}
                    onChange={id => onChange(selectDesign(custom, id))}
                />
            </PanelField>

            <PanelField label={t("kickRewardsSection.name")}>
                <input
                    className="panel-input"
                    type="text"
                    value={current.name}
                    maxLength={MAX_NAME}
                    placeholder={label({ ...current, name: "" })}
                    onChange={event => onChange(renameDesign(custom, event.target.value))}
                />
            </PanelField>

            <div className="setting-variant-field-actions">
                <button
                    type="button"
                    className="panel-button"
                    onClick={() => add({ name: "", html: "", css: "", js: "" })}
                >
                    <Plus size={16} />
                    <span>{t("app.customDesigns.new")}</span>
                </button>

                <button
                    type="button"
                    className="panel-button"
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
                    disabled={designs.length === 1}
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
                    onChange(removeDesign(custom));
                }}
                onCancel={() => setRemoving(false)}
            />
        </div>
    );
}
