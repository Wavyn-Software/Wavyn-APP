// src/routes/(panel)/panel/chat/page.tsx

import { MessageCircle } from "lucide-react";

import ChatOverlayPanel from "@/components/Chat/ChatOverlayPanel";
import { AlignmentField, ColorField, NumberField, OpacityField } from "@wavyn/core/components/Panel/Fields";
import PanelSection, { PanelGroup } from "@wavyn/core/components/Panel/PanelSection";

import { useOverlaySettingsOf } from "@/hooks/useOverlaySettings";

const BUBBLES = [
    { title: "Burbuja del broadcaster", prefix: "broadcaster" },
    { title: "Burbuja de los usuarios", prefix: "viewer" },
    { title: "Burbuja de los mensajes", prefix: "message" }
] as const;

export default function ChatPanel() {
    const source = useOverlaySettingsOf("chat", { broadcast: true });
    const { bind } = source;

    return (
        <ChatOverlayPanel
            icon={MessageCircle}
            title="Chat"
            source={source}
            overlay="chat"
            appearance={
                <PanelSection
                    title="Burbujas"
                    description="Configuración de las burbujas del chat."
                >
                    <div className="panel-grid panel-grid--3">
                        {BUBBLES.map(({ title, prefix }) => (
                            <PanelGroup
                                key={prefix}
                                title={title}
                            >
                                <OpacityField {...bind(`${prefix}BubbleOpacity`)} />

                                <ColorField
                                    label="Color de la burbuja"
                                    {...bind(`${prefix}BubbleColor`)}
                                />

                                <AlignmentField
                                    label="Posición de la burbuja"
                                    {...bind(`${prefix}BubblePosition`)}
                                />
                            </PanelGroup>
                        ))}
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
