// src/routes/(panel)/panel/multi-chat/page.tsx

import { formatDate, t } from "@wavyn/core/i18n";
import { AnimatePresence, motion } from "framer-motion";
import {
    ArrowDown,
    Check,
    Gavel,
    MessageSquareLock,
    MessageSquareText,
    Pause,
    Pin,
    PinOff,
    Radio,
    Wrench,
    X
} from "lucide-react";
import { type CSSProperties, useMemo, useState } from "react";

import ChatConnectionSection from "@/components/Chat/ChatConnectionSection";
import ChatPlatformsSection from "@/components/Chat/ChatPlatformsSection";
import ClearChatButton from "@/components/Chat/ClearChatButton";
import ChatComposer from "@wavyn/core/components/MultiChat/ChatComposer";
import ReconnectButton from "@/components/Layout/ReconnectButton";
import BlockedTermsSection from "@wavyn/core/components/Moderation/BlockedTermsSection";
import UnbanRequestsSection from "@wavyn/core/components/Moderation/UnbanRequestsSection";
import ChatModesSection from "@/components/MultiChat/ChatModesSection";
import CommandReply, { type CommandReplyEntry } from "@wavyn/core/components/MultiChat/CommandReply";
import { PinModal, ReasonModal, TimeoutModal } from "@wavyn/core/components/MultiChat/ModerationModals";
import MultiChatMessage from "@wavyn/core/components/MultiChat/MultiChatMessage";
import RedemptionActions from "@/components/Redemptions/RedemptionActions";
import MultiChatTextSection from "@/components/MultiChat/MultiChatTextSection";
import PlatformBadge from "@wavyn/core/components/MultiChat/PlatformBadge";
import ReplyBar from "@wavyn/core/components/MultiChat/ReplyBar";
import KickRewardsSection from "@wavyn/core/components/MultiChat/KickRewardsSection";
import PollsSection from "@wavyn/core/components/MultiChat/PollsSection";
import StreamInfoSection from "@wavyn/core/components/MultiChat/StreamInfoSection";
import UserCard from "@wavyn/core/components/MultiChat/UserCard";
import { useAutoModQueue, useChatModeration, useChatReply, usePinnedMessage } from "@/components/MultiChat/useMultiChatActions";
import useUserCard from "@/components/MultiChat/useUserCard";
import useTooltip from "@wavyn/core/hooks/useTooltip";
import HeaderToggle from "@wavyn/core/components/Panel/HeaderToggle";
import PanelPage from "@/components/Panel/PanelPage";

import useApplicationStatus from "@/hooks/useApplicationStatus";
import useChatScrollPause from "@wavyn/core/hooks/useChatScrollPause";
import useFont from "@/hooks/useFont";
import useMultiChat from "@/hooks/useMultiChat";
import { useOverlaySettingsOf } from "@/hooks/useOverlaySettings";
import type { Chatter } from "@wavyn/core/lib/chat/chatSuggestions";
import { kickPopoutChat, kickSlug } from "@/lib/kickLinks";
import openExternal from "@/lib/openExternal";
import { runChatCommand } from "@/services/ChatCommandService";
import { sendChatMessage } from "@/services/ChatSendService";
import { loadStreamInfo, saveStreamInfo } from "@/services/StreamInfoService";
import { canModerate } from "@wavyn/core/lib/chat/moderation";

import type { ChatMessage } from "@wavyn/core/shared/ChatMessage";
import type { MultiChatSettings } from "@/shared/models/MultiChatSettings";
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

function PausedStatus({
    reason,
    countdown,
    animationKey
}: Readonly<{ reason: string | null; countdown: number; animationKey: number }>) {
    if (reason === "temporary_cursor") {
        return (
            <>
                <span className="multi-chat-panel__cursor-count">
                    <svg
                        key={animationKey}
                        className="multi-chat-panel__cursor-count-ring"
                        viewBox="0 0 20 20"
                        aria-hidden="true"
                    >
                        <circle
                            className="multi-chat-panel__cursor-count-ring-bg"
                            cx="10"
                            cy="10"
                            r="8"
                        />
                        <circle
                            className="multi-chat-panel__cursor-count-ring-progress"
                            cx="10"
                            cy="10"
                            r="8"
                        />
                    </svg>

                    <span className="multi-chat-panel__cursor-count-value">{countdown}</span>
                </span>

                <span className="multi-chat-panel__scroll-paused-label">{t("chatView.chatPausedByTheMousePointer")}</span>
            </>
        );
    }

    if (reason === "scroll" || reason === "cursor") {
        return (
            <>
                <Pause
                    size={12}
                    fill="#a5b0c2"
                />

                <span className="multi-chat-panel__scroll-paused-label">
                    {reason === "scroll" ? t("chatView.chatPausedByScrolling") : t("chatView.chatPausedByTheMousePointer")}
                </span>
            </>
        );
    }

    return null;
}

/** Lo que se puede hacer con el autor de un mensaje. */
const getUserActions = ({ platform, isBroadcaster }: ChatMessage) =>
    isBroadcaster ? [] : (["warn", "timeout", "ban"] as const).filter(action => canModerate(platform, action));

/** Lo que se ve sobre el chat: solo uno a la vez. */
/** Las respuestas a comandos que se guardan en el chat. */
const MAX_COMMAND_REPLIES = 20;

type OpenSection = "configuration" | "modes" | "stream" | "moderation" | null;

/** Los botones de un canje de recompensa, debajo de su aviso en el chat. */
const renderRedemption = ({ platform, event }: ChatMessage) =>
    event?.redemption && (
        <RedemptionActions
            platform={platform}
            redemption={event.redemption}
            className="multi-chat-panel__redemption-actions"
        />
    );

export default function MultiChatPanel() {
    const tooltip = useTooltip();

    const { settings, loading, saving, change } = useOverlaySettingsOf("multi-chat", { broadcast: true });

    const { messages, remove, removeByUserId, clear } = useMultiChat();

    const [openSection, setOpenSection] = useState<OpenSection>(null);
    const showConfiguration = openSection === "configuration";
    const showModes = openSection === "modes";
    const showStream = openSection === "stream";
    const showModeration = openSection === "moderation";

    // Autor en negrita y mensaje en peso normal: se cargan los dos pesos.
    const { textStyle } = settings;
    useFont({ id: textStyle.fontId, family: textStyle.fontFamily, weight: 400 });
    useFont({ id: textStyle.fontId, family: textStyle.fontFamily, weight: 700 });

    // Fijar y responder: solo con la cuenta de moderación de la plataforma conectada.
    const { status } = useApplicationStatus();
    const canPinTwitch = Boolean(status?.streamElements.twitch.widgetModeration?.connected);
    const kickChannel = kickSlug(status);
    const kickLink = kickPopoutChat(kickChannel);
    const canReply = (platform: Platform) => Boolean(status?.streamElements[platform]?.widgetModeration?.connected);

    const { pinned, pinModal, setPinModal, pinLoading, confirmPin, unpin } = usePinnedMessage(canPinTwitch);

    const { replyTo, setReplyTo, replySending, sendReply } = useChatReply();

    const userCard = useUserCard();

    const { heldAutoModMessages, resolvingAutoModId, resolveAutoModMessage } = useAutoModQueue();

    const { modal, modalLoading, handleModerate, confirmModal, closeModal } = useChatModeration({
        remove,
        removeByUserId,
        onAction: () => tooltip.hide()
    });

    // Las respuestas a los comandos del campo: solo se ven aquí, no en el chat del directo
    const [commandReplies, setCommandReplies] = useState<CommandReplyEntry[]>([]);

    // Los mensajes y las respuestas a los comandos, en orden
    const timeline = useMemo(
        () =>
            [
                ...messages.map(message => ({ kind: "message" as const, message, timestamp: message.timestamp })),
                ...commandReplies.map(entry => ({ kind: "command" as const, entry, timestamp: entry.timestamp }))
            ].sort((a, b) => a.timestamp - b.timestamp),
        [messages, commandReplies]
    );

    const scroll = useChatScrollPause(timeline, heldAutoModMessages, openSection !== null);

    // Quienes han escrito en cada chat, el más reciente primero: se sugieren al escribir @ y en los comandos.
    const chatters = useMemo(() => {
        const found = new Map<string, Chatter>();
        for (let index = messages.length - 1; index >= 0; index--) {
            const { platform, user, system } = messages[index];
            const key = `${platform}-${user?.username?.toLowerCase()}`;
            if (system || !user?.username || found.has(key)) continue;
            found.set(key, { name: user.username, platform, avatar: user.profileImageUrl || undefined });
        }
        return [...found.values()];
    }, [messages]);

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
            fluid
            actions={
                <>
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
                            setCommandReplies([]);
                            return clear();
                        }}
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
                        openLink={url => void openExternal(url)}
                    />

                    <PollsSection
                        kickLink={kickLink}
                        openLink={url => void openExternal(url)}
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
                            openLink={url => void openExternal(url)}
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
                        openLink={url => void openExternal(url)}
                        reconnect={reload => (
                            <ReconnectButton
                                platform={Platform.Twitch}
                                onConnected={reload}
                            />
                        )}
                    />

                    <BlockedTermsSection
                        kickLink={kickLink}
                        openLink={url => void openExternal(url)}
                        reconnect={reload => (
                            <ReconnectButton
                                platform={Platform.Twitch}
                                onConnected={reload}
                            />
                        )}
                    />
                </div>
            )}

            {pinned && (
                <div
                    className="multi-chat-panel__pinned"
                    role="status"
                >
                    <Pin size={15} />

                    <div className="multi-chat-panel__pinned-content">
                        <span>
                            <strong>{pinned.senderName}:</strong> {pinned.text}
                        </span>

                        <small>
                            {pinned.endsAt
                                ? t("chatView.pinnedUntil", {
                                      time: formatDate(new Date(pinned.endsAt), { hour: "2-digit", minute: "2-digit" })
                                  })
                                : t("chatView.pinnedUntilEnd")}
                        </small>
                    </div>

                    <button
                        type="button"
                        onClick={() => void unpin()}
                    >
                        <PinOff size={13} />
                        {t("chatView.unpin")}
                    </button>
                </div>
            )}

            <div
                className="multi-chat-panel__chat-wrapper"
                style={textStyleVariables(textStyle)}
            >
                <div
                    ref={scroll.chatRef}
                    className="multi-chat-panel__chat"
                    onScroll={scroll.handleChatScroll}
                >
                    {timeline.length === 0 && heldAutoModMessages.length === 0 && (
                        <div className="multi-chat-panel__empty">
                            <MessageSquareText size={28} />
                            <strong>{t("chatView.waitingForMessages")}</strong>
                            <span>{t("chatView.messagesFromTheActivePlatformsWill")}</span>
                        </div>
                    )}

                    <AnimatePresence initial={false}>
                        {timeline.map(item => {
                            if (item.kind === "command") {
                                return (
                                    <CommandReply
                                        key={item.entry.id}
                                        entry={item.entry}
                                        onOpenLink={url => void openExternal(url)}
                                    />
                                );
                            }

                            const { message } = item;

                            return (
                                <MultiChatMessage
                                    key={message.id}
                                    message={message}
                                    tooltip={tooltip.anchor}
                                    onModerate={handleModerate}
                                    onOpenUser={selected => {
                                        tooltip.hide();
                                        userCard.open(selected);
                                    }}
                                    onReply={
                                        canReply(message.platform)
                                            ? replyMessage => {
                                                  tooltip.hide();
                                                  setReplyTo(replyMessage);
                                              }
                                            : undefined
                                    }
                                    onPin={
                                        canPinTwitch
                                            ? pinnableMessage => {
                                                  tooltip.hide();
                                                  setPinModal({ message: pinnableMessage });
                                              }
                                            : undefined
                                    }
                                    onOpenLink={url => void openExternal(url)}
                                    onMouseEnter={scroll.handleMessageMouseEnter}
                                    onMouseLeave={scroll.handleMessageMouseLeave}
                                    renderExtra={renderRedemption}
                                />
                            );
                        })}

                        {heldAutoModMessages.map(message => (
                            <motion.div
                                key={`automod-${message.id}`}
                                layout="position"
                                initial={{ opacity: 0, y: 8 }}
                                animate={{ opacity: 1, y: 0 }}
                                exit={{ opacity: 0, y: -8 }}
                                className="multi-chat-panel__message multi-chat-panel__message--automod"
                            >
                                <div className="multi-chat-panel__message-content">
                                    <div className="multi-chat-panel__author">
                                        <PlatformBadge platform={Platform.Twitch} />
                                        <strong className="multi-chat-panel__author-name">{message.user.displayName}:</strong>
                                        <span className="multi-chat-panel__automod-label">{t("chatView.heldByAutoMod")}</span>
                                    </div>

                                    <div className="multi-chat-panel__message-text">{message.message}</div>

                                    <div className="multi-chat-panel__automod-actions">
                                        <button
                                            type="button"
                                            onClick={() => void resolveAutoModMessage(message, "ALLOW")}
                                            disabled={resolvingAutoModId !== null}
                                        >
                                            <Check size={14} /> {t("chatView.approve")}
                                        </button>

                                        <button
                                            type="button"
                                            onClick={() => void resolveAutoModMessage(message, "DENY")}
                                            disabled={resolvingAutoModId !== null}
                                        >
                                            <X size={14} /> {t("chatView.deny")}
                                        </button>
                                    </div>
                                </div>
                            </motion.div>
                        ))}
                    </AnimatePresence>
                </div>
            </div>

            {scroll.chatPaused && (
                <button
                    type="button"
                    className="multi-chat-panel__scroll-paused"
                    onClick={() => scroll.scrollToBottom(true)}
                >
                    <span className="multi-chat-panel__scroll-paused-status">
                        <PausedStatus
                            reason={scroll.pausedReason}
                            countdown={scroll.cursorCountdown}
                            animationKey={scroll.cursorAnimationKey}
                        />

                        {scroll.hasNewMessages && (
                            <span className="multi-chat-panel__scroll-paused-count">
                                {t("chatView.newMessages", { count: scroll.newMessagesCount })}
                            </span>
                        )}
                    </span>

                    <span className="multi-chat-panel__scroll-paused-hover">
                        <ArrowDown size={12} />
                        <span>{t("chatView.scrollToTheEndOfThe")}</span>
                    </span>
                </button>
            )}

            {userCard.message && (
                <UserCard
                    message={userCard.message}
                    info={userCard.info}
                    sanctions={userCard.sanctions}
                    messages={userCard.messages}
                    messagesLoading={userCard.loading}
                    reconnect={t("app.multiChat.reconnectTwitchOnTheWavynHome")}
                    actions={getUserActions(userCard.message)}
                    onAction={action => {
                        if (!userCard.message) return;

                        handleModerate(action, userCard.message);
                        userCard.close();
                    }}
                    onOpenLink={url => void openExternal(url)}
                    onClose={userCard.close}
                />
            )}

            {modal && (modal.action === "ban" || modal.action === "warn") && (
                <ReasonModal
                    kind={modal.action}
                    message={modal.message}
                    loading={modalLoading}
                    onClose={closeModal}
                    onConfirm={reason => void confirmModal(reason)}
                />
            )}

            {modal?.action === "timeout" && (
                <TimeoutModal
                    message={modal.message}
                    loading={modalLoading}
                    onClose={closeModal}
                    onConfirm={seconds => void confirmModal(seconds)}
                />
            )}

            {replyTo ? (
                <ReplyBar
                    message={replyTo}
                    sending={replySending}
                    onSend={text => void sendReply(text)}
                    onCancel={() => setReplyTo(null)}
                />
            ) : (
                <ChatComposer
                    isAvailable={canReply}
                    chatters={chatters}
                    sendMessage={sendChatMessage}
                    runCommand={runChatCommand}
                    openLink={url => void openExternal(url)}
                    openPageAtOnce
                    onCommandResult={(command, results) =>
                        setCommandReplies(current => [
                            ...current.slice(-(MAX_COMMAND_REPLIES - 1)),
                            { id: `command-${Date.now()}`, timestamp: Date.now(), command, results }
                        ])
                    }
                    onPin={
                        canPinTwitch
                            ? text => {
                                  tooltip.hide();
                                  setPinModal({ text });
                              }
                            : undefined
                    }
                />
            )}

            {pinModal && (
                <PinModal
                    message={pinModal.message}
                    initialText={pinModal.text}
                    loading={pinLoading}
                    onClose={() => setPinModal(null)}
                    onConfirm={(durationSeconds, text) => void confirmPin(durationSeconds, text)}
                />
            )}

            {tooltip.portal}
        </PanelPage>
    );
}
