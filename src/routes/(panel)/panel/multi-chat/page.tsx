// src/routes/(panel)/panel/multi-chat/page.tsx

import { t } from "@wavyn/core/i18n";
import { Gavel, MessageSquareLock, MessageSquareText, Radio, Wrench } from "lucide-react";
import { type CSSProperties, useState } from "react";

import ChatConnectionSection from "@/components/Chat/ChatConnectionSection";
import ChatPlatformsSection from "@/components/Chat/ChatPlatformsSection";
import ClearChatButton from "@/components/Chat/ClearChatButton";
import ReconnectButton from "@/components/Layout/ReconnectButton";
import BlockedTermsSection from "@wavyn/core/components/Moderation/BlockedTermsSection";
import UnbanRequestsSection from "@wavyn/core/components/Moderation/UnbanRequestsSection";
import ChatModesSection from "@/components/MultiChat/ChatModesSection";
import RedemptionActions from "@/components/Redemptions/RedemptionActions";
import ViewersButton from "@wavyn/core/components/MultiChat/ViewersButton";
import ViewersSection from "@wavyn/core/components/MultiChat/ViewersSection";
import MultiChatTextSection from "@/components/MultiChat/MultiChatTextSection";
import KickRewardsSection from "@wavyn/core/components/MultiChat/KickRewardsSection";
import PollsSection from "@wavyn/core/components/MultiChat/PollsSection";
import StreamInfoSection from "@wavyn/core/components/MultiChat/StreamInfoSection";
import ChatView, { type ChatViewComposer } from "@wavyn/core/components/MultiChat/ChatView";
import { CHAT_ACTIONS, useAutoModQueue, usePinnedMessage } from "@/components/MultiChat/multiChatActions";
import HeaderToggle from "@wavyn/core/components/Panel/HeaderToggle";
import PanelPage from "@/components/Panel/PanelPage";
import CopyButton from "@wavyn/core/components/ui/CopyButton";
import { AppConfig } from "@/config/app";

import useApplicationStatus from "@/hooks/useApplicationStatus";
import useChannelCommands from "@/hooks/useChannelCommands";
import useChatScrollPause from "@wavyn/core/hooks/useChatScrollPause";
import useFont from "@/hooks/useFont";
import useMultiChat from "@/hooks/useMultiChat";
import useSayUnavailable from "@/hooks/useSayUnavailable";
import { useOverlaySettingsOf } from "@/hooks/useOverlaySettings";
import useViewers from "@wavyn/core/hooks/useViewers";
import { kickPopoutChat, kickSlug } from "@/lib/kickLinks";
import openExternal from "@/lib/openExternal";
import { runChatCommand } from "@/services/ChatCommandService";
import { sendChatMessage } from "@/services/ChatSendService";
import { loadStreamInfo, saveStreamInfo } from "@/services/StreamInfoService";

import { useToast } from "@wavyn/core/toast/ToastContext";
import { apiRequest } from "@wavyn/core/lib/api";
import { loadChatEmotes, type PlatformEmotes } from "@wavyn/core/lib/chat/emotes";
import { openPoints } from "@wavyn/core/lib/chat/twitchPoints";
import type { ChatMessage } from "@wavyn/core/shared/ChatMessage";
import type { MultiChatSettings } from "@/shared/models/MultiChatSettings";
import { TUTORIALS } from "@/lib/tutorials";
import { Platform } from "@wavyn/core/shared/Platform";

/** Variables CSS con la tipografía y el tamaño del texto del chat. */
function textStyleVariables({ fontFamily, fontSize }: MultiChatSettings["textStyle"]): CSSProperties {
    const size = Math.min(32, Math.max(10, fontSize || 15));

    return {
        "--multi-chat-font-family": `"${fontFamily}", Inter, system-ui, sans-serif`,
        "--multi-chat-font-size": `${size}px`,
        "--multi-chat-line": `${size + 5}px`
    } as CSSProperties;
}

/** Lo que se ve sobre el chat: solo uno a la vez. */
type OpenSection = "configuration" | "modes" | "stream" | "moderation" | "viewers" | null;

/** Los botones de un canje de recompensa, debajo de su aviso en el chat. */
const renderRedemption = ({ platform, event }: ChatMessage) =>
    event?.redemption && (
        <RedemptionActions
            platform={platform}
            redemption={event.redemption}
            className="multi-chat-panel__redemption-actions"
        />
    );

const openLink = (url: string) => void openExternal(url);

export default function MultiChatPanel() {
    const toast = useToast();

    const { settings, loading, saving, change } = useOverlaySettingsOf("multi-chat", { broadcast: true });

    const { messages, remove, removeByUserId, clear } = useMultiChat();

    const [openSection, setOpenSection] = useState<OpenSection>(null);
    const showConfiguration = openSection === "configuration";
    const showModes = openSection === "modes";
    const showStream = openSection === "stream";
    const showModeration = openSection === "moderation";
    const showViewers = openSection === "viewers";

    const viewers = useViewers();

    // Autor en negrita y mensaje en peso normal: se cargan los dos pesos.
    const { textStyle } = settings;
    useFont({ id: textStyle.fontId, family: textStyle.fontFamily, weight: 400 });
    useFont({ id: textStyle.fontId, family: textStyle.fontFamily, weight: 700 });

    // Fijar y responder: solo con la cuenta de moderación de la plataforma conectada.
    const { status } = useApplicationStatus();
    const canPinTwitch = Boolean(status?.streamElements.twitch.widgetModeration?.connected);
    const twitch = status?.streamElements.twitch;
    const twitchLogin = twitch?.connected ? twitch.user?.login : undefined;
    const kickChannel = kickSlug(status);
    const kickLink = kickPopoutChat(kickChannel);
    const canReply = (platform: Platform) => Boolean(status?.streamElements[platform]?.widgetModeration?.connected);

    const pin = usePinnedMessage(canPinTwitch);
    const { heldMessages, resolveHeld } = useAutoModQueue();

    // Al limpiar el chat se empieza de cero: también se van las respuestas a los comandos.
    const [chatKey, setChatKey] = useState(0);

    /** Lo que se envía a los chats, con la cuenta conectada de cada plataforma. */
    const sayUnavailable = useSayUnavailable();

    const composer: ChatViewComposer = {
        sendMessage: sendChatMessage,
        runCommand: runChatCommand,
        disabledCommands: () => ({ say: sayUnavailable }),
        onPoints: twitchLogin ? () => openPoints(twitchLogin) : undefined,
        openLink,
        openPageAtOnce: true,
        loadEmotes: platforms =>
            loadChatEmotes({
                channels: Object.fromEntries(
                    platforms.map(platform => {
                        const id = status?.streamElements[platform]?.user?.id;

                        return [platform, id ? String(id) : null];
                    })
                ),
                loadTwitch: () => apiRequest<PlatformEmotes>("/api/twitch/emotes"),
                loadKick: () => apiRequest<PlatformEmotes>("/api/kick/emotes")
            })
    };

    const channelCommands = useChannelCommands();
    const scroll = useChatScrollPause(messages, [...heldMessages, ...channelCommands], openSection !== null);

    /** YouTube no avisa por el socket de los mensajes borrados. */
    function onDeleted({ platform }: ChatMessage) {
        if (platform !== Platform.YouTube) return;

        toast.success({
            title: t("app.multiChatActions.messageDeleted"),
            message: t("app.multiChatActions.theMessageWasDeletedFromThe")
        });
    }

    /** Abre esa parte (y cierra la otra) o la cierra si ya estaba abierta. */
    function toggleSection(section: Exclude<OpenSection, null>) {
        scroll.rememberBottom();
        setOpenSection(current => (current === section ? null : section));
    }

    return (
        <PanelPage
            icon={MessageSquareText}
            title="Multi-Chat"
            saving={saving}
            loading={loading}
            className="multi-chat-panel"
            tutorial={TUTORIALS.multiChat}
            fluid
            titleExtra={
                <ViewersButton
                    viewers={viewers}
                    active={showViewers}
                    onToggle={() => toggleSection("viewers")}
                />
            }
            actions={
                <>
                    <CopyButton
                        value={AppConfig.moderationDownload}
                        label={t("app.moderationLink.label")}
                        className="multi-chat-panel__share"
                    >
                        {t("app.moderationLink.short")}
                    </CopyButton>

                    <HeaderToggle
                        active={showStream}
                        activeLabel={t("app.multiChat.stream")}
                        inactiveLabel={t("app.multiChat.stream")}
                        activeIcon={Radio}
                        inactiveIcon={Radio}
                        title={
                            showStream
                                ? t("app.multiChat.hideTheStreamInformation")
                                : t("app.multiChat.changeTheStreamTitleAndCategory")
                        }
                        onToggle={() => toggleSection("stream")}
                    />

                    {canPinTwitch && (
                        <HeaderToggle
                            active={showModeration}
                            activeLabel={t("app.chatConnectionSection.moderation")}
                            inactiveLabel={t("app.chatConnectionSection.moderation")}
                            activeIcon={Gavel}
                            inactiveIcon={Gavel}
                            title={
                                showModeration
                                    ? t("app.multiChat.hideTheChatModeration")
                                    : t("app.multiChat.unbanRequestsAndBlockedTermsOf")
                            }
                            onToggle={() => toggleSection("moderation")}
                        />
                    )}

                    <HeaderToggle
                        active={showModes}
                        activeLabel={t("app.multiChat.chatModes")}
                        inactiveLabel={t("app.multiChat.chatModes")}
                        activeIcon={MessageSquareLock}
                        inactiveIcon={MessageSquareLock}
                        title={showModes ? t("app.multiChat.hideTheChatModes") : t("app.multiChat.showTheChatModes")}
                        onToggle={() => toggleSection("modes")}
                    />

                    <HeaderToggle
                        active={showConfiguration}
                        activeLabel={t("app.getMetadata.settings")}
                        inactiveLabel={t("app.getMetadata.settings")}
                        activeIcon={Wrench}
                        inactiveIcon={Wrench}
                        title={showConfiguration ? t("app.multiChat.hideSettings") : t("app.multiChat.showSettings")}
                        onToggle={() => toggleSection("configuration")}
                    />
                </>
            }
        >
            {showConfiguration && (
                <div className="panel__body panel__body--collapsible">
                    <ChatConnectionSection />

                    <ChatPlatformsSection
                        value={settings.enableChats}
                        onChange={value => change("enableChats", value)}
                    />

                    <MultiChatTextSection
                        value={textStyle}
                        onChange={value => change("textStyle", value)}
                    />

                    <ClearChatButton
                        onClear={() => {
                            setChatKey(current => current + 1);
                            return clear();
                        }}
                    />
                </div>
            )}

            {showViewers && (
                <div className="panel__body panel__body--collapsible">
                    <ViewersSection
                        viewers={viewers}
                        messages={messages}
                        emptyText={t("app.multiChat.connectToSeeTheViewers")}
                        reconnect={reload => (
                            <ReconnectButton
                                platform={Platform.Twitch}
                                onConnected={reload}
                            />
                        )}
                        openLink={openLink}
                    />
                </div>
            )}

            {showStream && (
                <div className="panel__body panel__body--collapsible">
                    <StreamInfoSection
                        load={loadStreamInfo}
                        save={saveStreamInfo}
                        emptyText={t("app.multiChat.connectTwitchKickOrYouTubeOn")}
                        reconnect={(platform, reload) => (
                            <ReconnectButton
                                platform={platform}
                                onConnected={reload}
                            />
                        )}
                        openLink={openLink}
                    />

                    <PollsSection
                        kickLink={kickLink}
                        openLink={openLink}
                        reconnect={reload => (
                            <ReconnectButton
                                platform={Platform.Twitch}
                                onConnected={reload}
                            />
                        )}
                    />

                    {status?.streamElements.kick.connected && (
                        <KickRewardsSection
                            twitchLink="https://dashboard.twitch.tv/viewer-rewards/channel-points/rewards"
                            openLink={openLink}
                            reconnect={reload => (
                                <ReconnectButton
                                    platform={Platform.Kick}
                                    onConnected={reload}
                                />
                            )}
                        />
                    )}
                </div>
            )}

            {showModes && (
                <div className="panel__body panel__body--collapsible">
                    <ChatModesSection
                        twitch={canPinTwitch}
                        kickChannel={kickChannel}
                    />
                </div>
            )}

            {showModeration && canPinTwitch && (
                <div className="panel__body panel__body--collapsible">
                    <UnbanRequestsSection
                        kickLink={kickLink}
                        openLink={openLink}
                        reconnect={reload => (
                            <ReconnectButton
                                platform={Platform.Twitch}
                                onConnected={reload}
                            />
                        )}
                    />

                    <BlockedTermsSection
                        kickLink={kickLink}
                        openLink={openLink}
                        reconnect={reload => (
                            <ReconnectButton
                                platform={Platform.Twitch}
                                onConnected={reload}
                            />
                        )}
                    />
                </div>
            )}

            <ChatView
                key={chatKey}
                messages={messages}
                heldMessages={heldMessages}
                scroll={scroll}
                pin={pin}
                remove={remove}
                removeByUserId={(_platform, userId) => removeByUserId(userId)}
                resolveHeld={resolveHeld}
                remoteCommands={channelCommands}
                canReply={canReply}
                canPin={canPinTwitch}
                actions={CHAT_ACTIONS}
                userReconnect={t("app.multiChat.reconnectTwitchOnTheWavynHome")}
                composer={composer}
                openLink={openLink}
                renderExtra={renderRedemption}
                onDeleted={onDeleted}
                style={textStyleVariables(textStyle)}
            />
        </PanelPage>
    );
}
