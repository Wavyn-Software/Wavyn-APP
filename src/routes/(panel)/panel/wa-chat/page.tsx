// src/routes/(panel)/panel/wa-chat/page.tsx

import { MessagesSquare } from "lucide-react";

import { t } from "@wavyn/core/i18n";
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
                    title={t("app.chat.bubbles")}
                    tutorial="appearance"
                    description={t("app.chat.settingsOfTheChatBubbles")}
                >
                    <div className="panel-grid panel-grid--3">
                        <PanelGroup title={t("app.chat.broadcasterBubble")}>
                            <OpacityField {...bind("broadcasterBubbleOpacity")} />

                            <ColorField
                                label={t("app.waChat.broadcasterColor")}
                                {...bind("broadcasterBubbleColor")}
                            />
                        </PanelGroup>

                        <PanelGroup title={t("app.chat.userBubble")}>
                            <OpacityField {...bind("viewerBubbleOpacity")} />

                            <ColorField
                                label={t("app.waChat.userColor")}
                                {...bind("viewerBubbleColor")}
                            />
                        </PanelGroup>

                        <PanelGroup title={t("userCard.messages")}>
                            <ColorField
                                label={t("app.waChat.messageTextColor")}
                                {...bind("messageStyle", "fontColor")}
                            />
                        </PanelGroup>
                    </div>
                </PanelSection>
            }
            emoteFields={
                <>
                    <NumberField
                        label={t("app.chat.emoteHeightInTheMessage")}
                        unit="px"
                        min={1}
                        {...bind("imageHeight")}
                    />

                    <NumberField
                        label={t("app.chat.emoteHeightForEmoteOnlyMessages")}
                        unit="px"
                        min={1}
                        {...bind("emoteTypeImageHeight")}
                    />
                </>
            }
            badgeFields={
                <>
                    <NumberField
                        label={t("app.chat.broadcasterBadgeHeight")}
                        unit="px"
                        min={1}
                        {...bind("broadcasterBadgeHeight")}
                    />

                    <NumberField
                        label={t("app.chat.userBadgeHeight")}
                        unit="px"
                        min={1}
                        {...bind("viewerBadgeHeight")}
                    />
                </>
            }
        />
    );
}
