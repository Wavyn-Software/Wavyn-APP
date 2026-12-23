// src/routes/(panel)/panel/lineal-chat/page.tsx

import { MessageSquareMore } from "lucide-react";

import ChatOverlayPanel from "@/components/Chat/ChatOverlayPanel";
import { ColorField, NumberField, OpacityField, VerticalAlignmentField } from "@wavyn/core/components/Panel/Fields";
import PanelSection, { PanelGroup } from "@wavyn/core/components/Panel/PanelSection";

import { useOverlaySettingsOf } from "@/hooks/useOverlaySettings";

export default function LinealChatPanel() {
    const source = useOverlaySettingsOf("lineal-chat", { broadcast: true });
    const { bind } = source;

    return (
        <ChatOverlayPanel
            icon={MessageSquareMore}
            title="Lineal Chat"
            source={source}
            overlay="lineal-chat"
            appearance={
                <PanelSection
                    title="Colores"
                    description="Configuración de los colores del chat."
                >
                    <div className="panel-grid panel-grid--3">
                        <PanelGroup title="Fondo">
                            <OpacityField {...bind("backgroundOpacity")} />

                            <ColorField
                                label="Color del fondo"
                                {...bind("backgroundColor")}
                            />

                            <NumberField
                                label="Altura del fondo"
                                unit="px"
                                min={0}
                                {...bind("backgroundHeight")}
                            />
                        </PanelGroup>

                        <PanelGroup title="Mensajes">
                            <ColorField
                                label="Contenido del mensaje"
                                {...bind("messageStyle", "fontColor")}
                            />
                        </PanelGroup>

                        <PanelGroup title="Posición">
                            <VerticalAlignmentField
                                label="Posición del chat"
                                {...bind("backgroundPosition")}
                            />
                        </PanelGroup>
                    </div>
                </PanelSection>
            }
            emoteFields={
                <NumberField
                    label="Altura de los emotes en el mensaje"
                    unit="px"
                    min={1}
                    {...bind("imageHeight")}
                />
            }
        />
    );
}
