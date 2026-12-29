// src/components/Chat/ChatOverlayPanel.tsx

import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

import { t } from "@wavyn/core/i18n";
import ChatMessageFiltersSection from "@/components/Chat/ChatMessageFiltersSection";
import ChatConnectionSection from "@/components/Chat/ChatConnectionSection";
import ChatEventsSection from "@/components/Chat/ChatEventsSection";
import ChatPlatformsSection from "@/components/Chat/ChatPlatformsSection";
import ClearChatButton from "@/components/Chat/ClearChatButton";
import { NumberField, SwitchField } from "@wavyn/core/components/Panel/Fields";
import FontStyleField, { type FontStyle } from "@/components/Panel/FontStyleField";
import PanelPage from "@/components/Panel/PanelPage";
import PanelSection, { PanelGroup } from "@wavyn/core/components/Panel/PanelSection";

import useChatPersistent from "@/hooks/useChatPersistent";
import type { FilterableChatSettings } from "@/hooks/useOverlayChat";
import type { OverlaySettingsState } from "@/hooks/useOverlaySettings";
import CustomCodeLink from "@/components/CustomOverlay/CustomCodeLink";
import { TUTORIALS } from "@/lib/tutorials";

export interface ChatPanelSettings extends FilterableChatSettings {
    authorStyle: FontStyle;
    messageStyle: FontStyle;
}

interface Props<T extends ChatPanelSettings> {
    icon: LucideIcon;
    title: string;
    source: OverlaySettingsState<T>;
    /** Sección de colores/burbujas propia de cada overlay. */
    appearance: ReactNode;
    /** Campos de los emotes propios de cada overlay (tamaños). */
    emoteFields: ReactNode;
    /** Campos de los badges propios de cada overlay, si los muestra. */
    badgeFields?: ReactNode;
    /** El overlay, para el botón de su código personalizado. */
    overlay: string;
}

/**
 * Panel común de los overlays de chat (Chat, WA-Chat y Lineal-Chat).
 */
export default function ChatOverlayPanel<T extends ChatPanelSettings>({
    icon,
    title,
    source,
    appearance,
    emoteFields,
    badgeFields,
    overlay
}: Readonly<Props<T>>) {
    const { settings, defaults, loading, saving, change, patch } = source;

    // La caché de mensajes es común a todos los overlays de chat.
    const { clear } = useChatPersistent();

    return (
        <PanelPage
            icon={icon}
            title={title}
            saving={saving}
            loading={loading}
            actions={<CustomCodeLink overlay={overlay} />}
            tutorial={TUTORIALS.chat}
        >
            <ChatConnectionSection />

            <ChatPlatformsSection
                value={settings.enableChats}
                onChange={value => change("enableChats", value as T["enableChats"])}
            />

            <ClearChatButton onClear={clear} />

            {appearance}

            <PanelSection
                title={t("app.chatOverlayPanel.deleteMessagesAfterAWhile")}
                description={t("app.chatOverlayPanel.setsTheLifetimeOfTheMessages")}
            >
                <NumberField
                    label={t("app.chatOverlayPanel.messageLifetime")}
                    unit={t("app.common.seconds")}
                    min={0}
                    value={settings.messageTimeout}
                    defaultValue={defaults.messageTimeout}
                    onChange={value => change("messageTimeout", value as T["messageTimeout"])}
                />
            </PanelSection>

            <FontStyleField
                title={t("app.chatOverlayPanel.author")}
                value={settings.authorStyle}
                defaultValue={defaults.authorStyle}
                onChange={values => patch("authorStyle", values as Partial<T["authorStyle"]>)}
            />

            <FontStyleField
                title={t("moderationModals.message")}
                value={settings.messageStyle}
                defaultValue={defaults.messageStyle}
                onChange={values => patch("messageStyle", values as Partial<T["messageStyle"]>)}
            />

            <PanelSection
                title={t("app.chatOverlayPanel.images")}
                description={t("app.chatOverlayPanel.sizeAndSourcesOfTheEmotes")}
            >
                <div className="panel-grid panel-grid--2">
                    <PanelGroup title="Emotes">
                        <SwitchField
                            label={t("app.chatOverlayPanel.use7TVEmotes")}
                            value={settings.enableEmote["7TV"]}
                            defaultValue={defaults.enableEmote["7TV"]}
                            onChange={value => patch("enableEmote", { "7TV": value } as Partial<T["enableEmote"]>)}
                        />

                        {emoteFields}
                    </PanelGroup>

                    {badgeFields && <PanelGroup title="Badges">{badgeFields}</PanelGroup>}
                </div>
            </PanelSection>

            <ChatEventsSection
                value={settings.events}
                onChange={value => change("events", value as T["events"])}
            />

            <ChatMessageFiltersSection
                ignoreCommands={settings.ignoreCommands}
                ignoreUsers={settings.ignoreUsers}
                defaultIgnoreCommands={defaults.ignoreCommands}
                showSharedChat={settings.showSharedChat}
                defaultShowSharedChat={defaults.showSharedChat}
                onShowSharedChatChange={value => change("showSharedChat", value as T["showSharedChat"])}
                onIgnoreCommandsChange={value => change("ignoreCommands", value as T["ignoreCommands"])}
                onIgnoreUsersChange={value => change("ignoreUsers", value as T["ignoreUsers"])}
            />
        </PanelPage>
    );
}
