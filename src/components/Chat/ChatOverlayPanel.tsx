// src/components/Chat/ChatOverlayPanel.tsx

"use client";

import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

import ChatMessageFiltersSection from "@/components/Chat/ChatMessageFiltersSection";
import ChatModerationSection from "@/components/Chat/ChatModerationSection";
import ChatPlatformsSection from "@/components/Chat/ChatPlatformsSection";
import ClearChatButton from "@/components/Chat/ClearChatButton";
import { NumberField, SwitchField } from "@/components/Panel/Fields";
import FontStyleField, { type FontStyle } from "@/components/Panel/FontStyleField";
import PanelPage from "@/components/Panel/PanelPage";
import PanelSection from "@/components/Panel/PanelSection";

import useChatPersistent from "@/hooks/useChatPersistent";
import type { FilterableChatSettings } from "@/hooks/useOverlayChat";
import type { OverlaySettingsState } from "@/hooks/useOverlaySettings";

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
    /** Campos de tamaño de imágenes propios de cada overlay. */
    imageFields: ReactNode;
}

/**
 * Panel común de los overlays de chat (Chat, WA-Chat y Lineal-Chat).
 */
export default function ChatOverlayPanel<T extends ChatPanelSettings>({
    icon,
    title,
    source,
    appearance,
    imageFields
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
        >
            <ChatModerationSection />

            <ChatPlatformsSection
                value={settings.enableChats}
                onChange={value => change("enableChats", value as T["enableChats"])}
            />

            <ClearChatButton onClear={clear} />

            {appearance}

            <PanelSection
                title="Eliminar mensajes después de un tiempo"
                description="Establece el tiempo de vida de los mensajes. 0 = ∞ (no se elimina)."
            >
                <div className="panel-grid panel-grid--3">
                    <NumberField
                        label="Tiempo de vida de los mensajes"
                        unit="segundos"
                        min={0}
                        value={settings.messageTimeout}
                        defaultValue={defaults.messageTimeout}
                        onChange={value => change("messageTimeout", value as T["messageTimeout"])}
                    />
                </div>
            </PanelSection>

            <div className="panel-grid panel-grid--2">
                <FontStyleField
                    title="Autor"
                    value={settings.authorStyle}
                    defaultValue={defaults.authorStyle}
                    onChange={values => patch("authorStyle", values as Partial<T["authorStyle"]>)}
                />

                <FontStyleField
                    title="Mensaje"
                    value={settings.messageStyle}
                    defaultValue={defaults.messageStyle}
                    onChange={values => patch("messageStyle", values as Partial<T["messageStyle"]>)}
                />
            </div>

            <PanelSection
                title="Imágenes"
                description="Tamaño y fuentes de los emotes."
            >
                <SwitchField
                    label="Usar emotes de 7TV"
                    value={settings.enableEmote["7TV"]}
                    defaultValue={defaults.enableEmote["7TV"]}
                    onChange={value => patch("enableEmote", { "7TV": value } as Partial<T["enableEmote"]>)}
                />

                <div className="panel-grid panel-grid--2">{imageFields}</div>
            </PanelSection>

            <ChatMessageFiltersSection
                ignoreCommands={settings.ignoreCommands}
                ignoreUsers={settings.ignoreUsers}
                defaultIgnoreCommands={defaults.ignoreCommands}
                onIgnoreCommandsChange={value => change("ignoreCommands", value as T["ignoreCommands"])}
                onIgnoreUsersChange={value => change("ignoreUsers", value as T["ignoreUsers"])}
            />
        </PanelPage>
    );
}
