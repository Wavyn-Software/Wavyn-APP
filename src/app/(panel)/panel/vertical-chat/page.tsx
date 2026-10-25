// src/app/(panel)/panel/vertical-chat/page.tsx

"use client";

import { MessageSquareMore } from "lucide-react";

import { ColorField, NumberField } from "@/components/Panel/Fields";
import FontStyleField from "@/components/Panel/FontStyleField";
import PanelPage from "@/components/Panel/PanelPage";
import PanelSection from "@/components/Panel/PanelSection";

import useVerticalChatSettings from "@/hooks/useVerticalChatSettings";

import { MessageType } from "@/shared/socket/MessageType";

export default function VerticalChatPanel() {
    const { settings, defaults, loading, saving, bind, patch } = useVerticalChatSettings({
        broadcast: MessageType.VerticalChatSettingsUpdated
    });

    return (
        <PanelPage
            icon={MessageSquareMore}
            title="Vertical Chat"
            saving={saving}
            loading={loading}
        >
            <div className="panel-grid panel-grid--2">
                <PanelSection
                    title="Color de referencia"
                    description="Solo sirve para detectar nombres de autor parecidos y mostrar su color invertido. No se aplica al fondo del overlay."
                >
                    <ColorField
                        label="Color"
                        {...bind("authorContrastColor")}
                    />
                </PanelSection>

                <PanelSection title="Badges">
                    <NumberField
                        label="Altura de las badges"
                        unit="px"
                        min={8}
                        max={120}
                        {...bind("badgeHeight")}
                    />
                </PanelSection>
            </div>

            <div className="panel-grid panel-grid--2">
                <FontStyleField
                    title="Nombre del autor"
                    value={settings.authorStyle}
                    defaultValue={defaults.authorStyle}
                    onChange={values => patch("authorStyle", values)}
                />

                <FontStyleField
                    title="Contenido del mensaje"
                    value={settings.messageStyle}
                    defaultValue={defaults.messageStyle}
                    colorKey="fontColor"
                    onChange={values => patch("messageStyle", values)}
                />
            </div>
        </PanelPage>
    );
}
