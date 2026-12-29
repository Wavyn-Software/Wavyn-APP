// src/routes/(panel)/panel/vertical-chat/page.tsx

import { MessageSquareMore } from "lucide-react";

import { t } from "@wavyn/core/i18n";
import ChatConnectionSection from "@/components/Chat/ChatConnectionSection";
import ChatMessageFiltersSection from "@/components/Chat/ChatMessageFiltersSection";
import ChatEventsSection from "@/components/Chat/ChatEventsSection";
import ChatPlatformsSection from "@/components/Chat/ChatPlatformsSection";
import ClearChatButton from "@/components/Chat/ClearChatButton";
import { ColorField, NumberField, SwitchField } from "@wavyn/core/components/Panel/Fields";
import FontStyleField from "@/components/Panel/FontStyleField";
import PanelPage from "@/components/Panel/PanelPage";
import PanelSection, { PanelGroup } from "@wavyn/core/components/Panel/PanelSection";

import useChatPersistent from "@/hooks/useChatPersistent";
import { useOverlaySettingsOf } from "@/hooks/useOverlaySettings";
import CustomCodeLink from "@/components/CustomOverlay/CustomCodeLink";
import { TUTORIALS } from "@/lib/tutorials";

export default function VerticalChatPanel() {
    const { settings, defaults, loading, saving, bind, change, patch } = useOverlaySettingsOf("vertical-chat", {
        broadcast: true
    });

    // La caché de mensajes es común a todos los overlays de chat.
    const { clear } = useChatPersistent();

    return (
        <PanelPage
            icon={MessageSquareMore}
            title="Vertical Chat"
            saving={saving}
            loading={loading}
            actions={<CustomCodeLink overlay="vertical-chat" />}
            tutorial={TUTORIALS.chat}
        >
            <ChatConnectionSection />

            <ChatPlatformsSection
                value={settings.enableChats}
                onChange={value => change("enableChats", value)}
            />

            <ClearChatButton onClear={clear} />

            <PanelSection
                title={t("app.verticalChat.referenceColor")}
                description={t("app.verticalChat.itIsOnlyUsedToDetect")}
            >
                <ColorField
                    label="Color"
                    {...bind("authorContrastColor")}
                />
            </PanelSection>

            <PanelSection
                title={t("app.chatOverlayPanel.deleteMessagesAfterAWhile")}
                description={t("app.chatOverlayPanel.setsTheLifetimeOfTheMessages")}
            >
                <NumberField
                    label={t("app.chatOverlayPanel.messageLifetime")}
                    unit={t("app.common.seconds")}
                    min={0}
                    {...bind("messageTimeout")}
                />
            </PanelSection>

            <FontStyleField
                tutorial="appearance"
                title={t("app.verticalChat.authorName")}
                value={settings.authorStyle}
                defaultValue={defaults.authorStyle}
                onChange={values => patch("authorStyle", values)}
            />

            <FontStyleField
                title={t("app.linealChat.messageContent")}
                value={settings.messageStyle}
                defaultValue={defaults.messageStyle}
                colorKey="fontColor"
                onChange={values => patch("messageStyle", values)}
            />

            <PanelSection
                title={t("app.chatOverlayPanel.images")}
                description={t("app.chatOverlayPanel.sizeAndSourcesOfTheEmotes")}
            >
                <div className="panel-grid panel-grid--2">
                    <PanelGroup title="Emotes">
                        <SwitchField
                            label={t("app.chatOverlayPanel.use7TVEmotes")}
                            {...bind("enableEmote", "7TV")}
                        />
                    </PanelGroup>

                    <PanelGroup title="Badges">
                        <NumberField
                            label={t("app.verticalChat.badgeHeight")}
                            unit="px"
                            min={8}
                            max={120}
                            {...bind("badgeHeight")}
                        />
                    </PanelGroup>
                </div>
            </PanelSection>

            <ChatEventsSection
                value={settings.events}
                onChange={value => change("events", value)}
            />

            <ChatMessageFiltersSection
                ignoreCommands={settings.ignoreCommands}
                ignoreUsers={settings.ignoreUsers}
                defaultIgnoreCommands={defaults.ignoreCommands}
                showSharedChat={settings.showSharedChat}
                defaultShowSharedChat={defaults.showSharedChat}
                onShowSharedChatChange={value => change("showSharedChat", value)}
                onIgnoreCommandsChange={value => change("ignoreCommands", value)}
                onIgnoreUsersChange={value => change("ignoreUsers", value)}
            />
        </PanelPage>
    );
}
