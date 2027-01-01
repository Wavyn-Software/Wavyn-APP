import { AnimatePresence, motion } from "framer-motion";
import ChatEventBlock from "@/components/Chat/ChatEventBlock";
import SourceBadge from "@/components/Chat/SourceBadge";
import { useEffect, useMemo, useRef, useState } from "react";
import useFont from "@/hooks/useFont";
import useOverlayChat from "@/hooks/useOverlayChat";
import { Platform } from "@wavyn/core/shared/Platform";
import { getAuthorColor } from "@wavyn/core/lib/colors";
import CustomOverlayRenderer, { CustomOverlayStyle } from "@/components/CustomOverlay/CustomOverlayRenderer";
import { hasMessage, isEventOnly } from "@/shared/models/ChatEventSettings";
import { customChatData } from "@/lib/customChatData";

const LOCAL_KICK_BADGES = new Set(["bot", "broadcaster", "moderator", "verified"]);

export default function VerticalChatOverlay() {
    const { messages, settings } = useOverlayChat("vertical-chat", { parseLinks: true });
    const containerRef = useRef<HTMLDivElement>(null);
    const itemRefs = useRef(new Map<string, HTMLElement>());

    useFont({
        id: settings.authorStyle.fontId,
        family: settings.authorStyle.fontFamily,
        weight: settings.authorStyle.fontWeight
    });
    useFont({
        id: settings.messageStyle.fontId,
        family: settings.messageStyle.fontFamily,
        weight: settings.messageStyle.fontWeight
    });

    // Los que ya han salido por el borde superior no vuelven, aunque sigan en la caché del chat.
    const [goneIds, setGoneIds] = useState<ReadonlySet<string>>(() => new Set());

    const displayMessages = useMemo(
        () => messages.filter(message => !goneIds.has(message.id)).sort((a, b) => a.timestamp - b.timestamp),
        [messages, goneIds]
    );

    // Al empujar los mensajes nuevos, los que salen por el borde superior se retiran del overlay.
    useEffect(() => {
        const removeMessagesAboveViewport = () => {
            const container = containerRef.current;
            if (!container) return;
            const top = container.getBoundingClientRect().top;
            const expiredIds = new Set(
                displayMessages
                    .filter(message => {
                        const element = itemRefs.current.get(message.id);
                        return element ? element.getBoundingClientRect().bottom <= top : false;
                    })
                    .map(message => message.id)
            );
            if (!expiredIds.size) return;

            // De los que ya no están en la caché no hace falta acordarse.
            setGoneIds(
                current => new Set(messages.map(message => message.id).filter(id => current.has(id) || expiredIds.has(id)))
            );
        };
        const interval = window.setInterval(removeMessagesAboveViewport, 100);
        removeMessagesAboveViewport();
        return () => window.clearInterval(interval);
    }, [displayMessages, messages]);

    return (
        <main className="overlay-root vertical-chat">
            {settings.custom.isCustom && (
                <CustomOverlayStyle
                    type="vertical-chat"
                    css={settings.custom.css}
                />
            )}
            <div
                className="vertical-chat__viewport"
                ref={containerRef}
            >
                <div className="vertical-chat__messages">
                    <AnimatePresence initial={false}>
                        {displayMessages.map(message => (
                            <motion.article
                                key={message.id}
                                ref={element => {
                                    if (element) itemRefs.current.set(message.id, element);
                                    else itemRefs.current.delete(message.id);
                                }}
                                className="vertical-chat__message"
                                layout="position"
                                initial={{ opacity: 0, y: 18 }}
                                animate={{ opacity: 1, y: 0 }}
                                exit={{ opacity: 0, y: -10 }}
                                transition={{ duration: 0.18, ease: "easeOut" }}
                            >
                                {settings.custom.isCustom ? (
                                    <CustomOverlayRenderer
                                        type="vertical-chat"
                                        settings={settings.custom}
                                        data={customChatData(message)}
                                        withStyle={false}
                                    />
                                ) : (
                                    <>
                                        {/* Mensaje con aviso (canje, renovación, KICKs...): en un bloque con el icono y el color del evento. */}
                                        <ChatEventBlock
                                            event={message.event}
                                            font={settings.messageStyle}
                                        >
                                            {!isEventOnly(message) && (
                                                <div
                                                    className="vertical-chat__message-content"
                                                    style={{
                                                        fontSize: settings.messageStyle.fontSize,
                                                        lineHeight: `${settings.messageStyle.fontSize + 5}px`
                                                    }}
                                                >
                                                    <span className="vertical-chat__author">
                                                        <SourceBadge
                                                            message={message}
                                                            height={settings.badgeHeight}
                                                        />

                                                        {message.badges?.map(badge => {
                                                            const src =
                                                                message.platform === Platform.Kick &&
                                                                LOCAL_KICK_BADGES.has(badge.id)
                                                                    ? `/badges/kick/${encodeURIComponent(badge.id)}.svg`
                                                                    : badge.imageUrl;
                                                            return src ? (
                                                                <img
                                                                    key={badge.id}
                                                                    src={src}
                                                                    alt=""
                                                                    style={{ height: settings.badgeHeight }}
                                                                />
                                                            ) : null;
                                                        })}
                                                        <strong
                                                            style={{
                                                                color: getAuthorColor(
                                                                    message.user.color || "#000000",
                                                                    settings.authorContrastColor
                                                                ),
                                                                fontFamily: settings.authorStyle.fontFamily,
                                                                fontSize: settings.authorStyle.fontSize,
                                                                lineHeight: `${settings.authorStyle.fontSize + 5}px`,
                                                                fontWeight: settings.authorStyle.fontWeight
                                                            }}
                                                        >
                                                            {message.user.displayName}
                                                            {hasMessage(message) && ":"}
                                                        </strong>
                                                    </span>
                                                    <span
                                                        className="vertical-chat__content"
                                                        style={{
                                                            color: settings.messageStyle.fontColor,
                                                            fontFamily: settings.messageStyle.fontFamily,
                                                            fontSize: settings.messageStyle.fontSize,
                                                            lineHeight: `${settings.messageStyle.fontSize + 5}px`,
                                                            fontWeight: settings.messageStyle.fontWeight
                                                        }}
                                                    >
                                                        {message.fragments?.map((fragment, index) =>
                                                            fragment.type === "emote" ? (
                                                                <img
                                                                    key={`${message.id}-${index}`}
                                                                    src={fragment.imageUrl}
                                                                    alt={fragment.text ?? ""}
                                                                    title={fragment.text ?? undefined}
                                                                    style={{ height: settings.messageStyle.fontSize + 5 }}
                                                                />
                                                            ) : fragment.type === "link" ? (
                                                                <a
                                                                    key={`${message.id}-${index}`}
                                                                    href={fragment.url}
                                                                    target="_blank"
                                                                    rel="noreferrer"
                                                                >
                                                                    {fragment.text}
                                                                </a>
                                                            ) : (
                                                                <span key={`${message.id}-${index}`}>{fragment.text}</span>
                                                            )
                                                        )}
                                                    </span>
                                                </div>
                                            )}
                                        </ChatEventBlock>
                                    </>
                                )}
                            </motion.article>
                        ))}
                    </AnimatePresence>
                </div>
            </div>
        </main>
    );
}
