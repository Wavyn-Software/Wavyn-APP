// src/routes/(panel)/panel/vertical-chat/page.tsx

import { MessageSquareMore } from "lucide-react";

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
        >
            <ChatConnectionSection />

            <ChatPlatformsSection
                value={settings.enableChats}
                onChange={value => change("enableChats", value)}
            />

            <ClearChatButton onClear={clear} />

            <PanelSection
                title="Color de referencia"
                description="Solo sirve para detectar nombres de autor parecidos y mostrar su color invertido. No se aplica al fondo del overlay."
            >
                <ColorField
                    label="Color"
                    {...bind("authorContrastColor")}
                />
            </PanelSection>

            <PanelSection
                title="Eliminar mensajes después de un tiempo"
                description="Establece el tiempo de vida de los mensajes. 0 = ∞ (no se elimina)."
            >
                <NumberField
                    label="Tiempo de vida de los mensajes"
                    unit="segundos"
                    min={0}
                    {...bind("messageTimeout")}
                />
            </PanelSection>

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

            <PanelSection
                title="Imágenes"
                description="Tamaño y fuentes de los emotes y los badges."
            >
                <div className="panel-grid panel-grid--2">
                    <PanelGroup title="Emotes">
                        <SwitchField
                            label="Usar emotes de 7TV"
                            {...bind("enableEmote", "7TV")}
                        />
                    </PanelGroup>

                    <PanelGroup title="Badges">
                        <NumberField
                            label="Altura de las badges"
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
