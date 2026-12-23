// src/routes/(panel)/panel/wa-chat/page.tsx

import { MessagesSquare } from "lucide-react";

import ChatOverlayPanel from "@/components/Chat/ChatOverlayPanel";
import { ColorField, NumberField, OpacityField } from "@wavyn/core/components/Panel/Fields";
import PanelSection, { PanelGroup } from "@wavyn/core/components/Panel/PanelSection";

import { useOverlaySettingsOf } from "@/hooks/useOverlaySettings";

export default function WaChatPanel() {
    const source = useOverlaySettingsOf("wa-chat", { broadcast: true });
    const { bind } = source;

    return (
        <ChatOverlayPanel
            icon={MessagesSquare}
            title="WA - Chat"
            source={source}
            overlay="wa-chat"
            appearance={
                <PanelSection
                    title="Burbujas"
                    description="Configuración de las burbujas del chat."
                >
                    <div className="panel-grid panel-grid--3">
                        <PanelGroup title="Burbuja del broadcaster">
                            <OpacityField {...bind("broadcasterBubbleOpacity")} />

                            <ColorField
                                label="Color del broadcaster"
                                {...bind("broadcasterBubbleColor")}
                            />
                        </PanelGroup>

                        <PanelGroup title="Burbuja de los usuarios">
                            <OpacityField {...bind("viewerBubbleOpacity")} />

                            <ColorField
                                label="Color de usuarios"
                                {...bind("viewerBubbleColor")}
                            />
                        </PanelGroup>

                        <PanelGroup title="Mensajes">
                            <ColorField
                                label="Color del texto de los mensajes"
                                {...bind("messageStyle", "fontColor")}
                            />
                        </PanelGroup>
                    </div>
                </PanelSection>
            }
            emoteFields={
                <>
                    <NumberField
                        label="Altura de los emotes en el mensaje"
                        unit="px"
                        min={1}
                        {...bind("imageHeight")}
                    />

                    <NumberField
                        label="Altura de los emotes de solo emote"
                        unit="px"
                        min={1}
                        {...bind("emoteTypeImageHeight")}
                    />
                </>
            }
            badgeFields={
                <>
                    <NumberField
                        label="Altura de los badges del broadcaster"
                        unit="px"
                        min={1}
                        {...bind("broadcasterBadgeHeight")}
                    />

                    <NumberField
                        label="Altura de los badges de los usuarios"
                        unit="px"
                        min={1}
                        {...bind("viewerBadgeHeight")}
                    />
                </>
            }
        />
    );
}
