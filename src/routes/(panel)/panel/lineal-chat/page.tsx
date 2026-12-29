// src/routes/(panel)/panel/lineal-chat/page.tsx

import { MessageSquareMore } from "lucide-react";

import { t } from "@wavyn/core/i18n";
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
                    title={t("app.pollsOverlayPanel.colors")}
                    tutorial="appearance"
                    description={t("app.linealChat.settingsOfTheChatColors")}
                >
                    <div className="panel-grid panel-grid--3">
                        <PanelGroup title={t("app.pollsOverlayPanel.background")}>
                            <OpacityField {...bind("backgroundOpacity")} />

                            <ColorField
                                label={t("app.linealChat.backgroundColor")}
                                {...bind("backgroundColor")}
                            />

                            <NumberField
                                label={t("app.linealChat.backgroundHeight")}
                                unit="px"
                                min={0}
                                {...bind("backgroundHeight")}
                            />
                        </PanelGroup>

                        <PanelGroup title={t("userCard.messages")}>
                            <ColorField
                                label={t("app.linealChat.messageContent")}
                                {...bind("messageStyle", "fontColor")}
                            />
                        </PanelGroup>

                        <PanelGroup title={t("fields.position")}>
                            <VerticalAlignmentField
                                label={t("app.linealChat.chatPosition")}
                                {...bind("backgroundPosition")}
                            />
                        </PanelGroup>
                    </div>
                </PanelSection>
            }
            emoteFields={
                <NumberField
                    label={t("app.chat.emoteHeightInTheMessage")}
                    unit="px"
                    min={1}
                    {...bind("imageHeight")}
                />
            }
        />
    );
}
