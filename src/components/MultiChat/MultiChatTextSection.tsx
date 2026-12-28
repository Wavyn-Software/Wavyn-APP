// src/components/MultiChat/MultiChatTextSection.tsx

import { t } from "@wavyn/core/i18n";
import FontSelector from "@/components/Panel/FontSelector";
import { PanelField, UnitNumberInput } from "@wavyn/core/components/Panel/Fields";
import PanelSection from "@wavyn/core/components/Panel/PanelSection";
import ResetButton from "@wavyn/core/components/Panel/ResetButton";

import { DEFAULT_MULTI_CHAT_OVERLAY_SETTINGS, type MultiChatSettings } from "@/shared/models/MultiChatSettings";

type TextStyle = MultiChatSettings["textStyle"];

interface Props {
    value: TextStyle;
    onChange: (value: TextStyle) => void;
}

const DEFAULT_TEXT_STYLE = DEFAULT_MULTI_CHAT_OVERLAY_SETTINGS.textStyle;

/**
 * Tipografía y tamaño del texto del chat: se aplican a la vez al nombre del
 * autor y al mensaje.
 */
export default function MultiChatTextSection({ value, onChange }: Readonly<Props>) {
    return (
        <PanelSection
            title={t("app.multiChatTextSection.text")}
            description={t("app.multiChatTextSection.fontAndSizeOfTheAuthor")}
            actions={
                <ResetButton
                    value={value}
                    defaultValue={DEFAULT_TEXT_STYLE}
                    onReset={() => onChange(DEFAULT_TEXT_STYLE)}
                />
            }
        >
            <div className="panel-font multi-chat-panel__text-style">
                <PanelField
                    label={t("app.multiChatTextSection.font")}
                    className="panel-font__family"
                >
                    <FontSelector
                        fontId={value.fontId}
                        fontFamily={value.fontFamily}
                        onChange={(fontId, fontFamily) => onChange({ ...value, fontId, fontFamily })}
                    />
                </PanelField>

                <PanelField
                    label={t("app.multiChatTextSection.size")}
                    className="panel-field--number"
                >
                    <UnitNumberInput
                        value={value.fontSize}
                        min={10}
                        max={32}
                        unit="px"
                        onChange={fontSize => onChange({ ...value, fontSize })}
                    />
                </PanelField>
            </div>
        </PanelSection>
    );
}
