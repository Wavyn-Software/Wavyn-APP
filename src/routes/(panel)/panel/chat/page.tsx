// src/routes/(panel)/panel/chat/page.tsx

import { MessageCircle } from "lucide-react";

import { t } from "@wavyn/core/i18n";
import ChatOverlayPanel from "@/components/Chat/ChatOverlayPanel";
import { AlignmentField, ColorField, NumberField, OpacityField } from "@wavyn/core/components/Panel/Fields";
import PanelSection, { PanelGroup } from "@wavyn/core/components/Panel/PanelSection";

import { useOverlaySettingsOf } from "@/hooks/useOverlaySettings";

const BUBBLES = [
    {
        get title() {
            return t("app.chat.broadcasterBubble");
        },
        prefix: "broadcaster"
    },
    {
        get title() {
            return t("app.chat.userBubble");
        },
        prefix: "viewer"
    },
    {
        get title() {
            return t("app.chat.messageBubble");
        },
        prefix: "message"
    }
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
                    title={t("app.chat.bubbles")}
                    tutorial="appearance"
                    description={t("app.chat.settingsOfTheChatBubbles")}
                >
                    <div className="panel-grid panel-grid--3">
                        {BUBBLES.map(({ title, prefix }) => (
                            <PanelGroup
                                key={prefix}
                                title={title}
                            >
                                <OpacityField {...bind(`${prefix}BubbleOpacity`)} />

                                <ColorField
                                    label={t("app.chat.bubbleColor")}
                                    {...bind(`${prefix}BubbleColor`)}
                                />

                                <AlignmentField
                                    label={t("app.chat.bubblePosition")}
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
