// src/routes/(overlay)/wa-chat/page.tsx

import { AnimatePresence, motion } from "framer-motion";
import { ChatEventHeader, eventBubbleColor } from "@/components/Chat/ChatEventBlock";
import SourceBadge from "@/components/Chat/SourceBadge";
import { CSSProperties } from "react";

import { Bubble, BubbleContent } from "@/components/ui/Bubble";

import useModerationWidgets from "@/hooks/useModerationWidgets";
import useOverlayChat from "@/hooks/useOverlayChat";
import useScrollingChatMessages from "@/hooks/useScrollingChatMessages";

import useFont from "@/hooks/useFont";

import { getAuthorColor, getReadableAuthorColor } from "@wavyn/core/lib/colors";
import CustomOverlayRenderer, { CustomOverlayStyle } from "@/components/CustomOverlay/CustomOverlayRenderer";
import { isEventOnly } from "@/shared/models/ChatEventSettings";
import { customChatData } from "@/lib/customChatData";

export default function WaChatOverlay() {
    const { messages, settings } = useOverlayChat("wa-chat");

    const { displayMessages, containerRef, setMessageRef } = useScrollingChatMessages(messages);

    const moderationWidgets = useModerationWidgets();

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

    return (
        <main className="overlay-root wa-chat">
            {settings.custom.isCustom && (
                <CustomOverlayStyle
                    type="wa-chat"
                    css={settings.custom.css}
                />
            )}
            {moderationWidgets.map(widget => (
                <iframe
                    key={widget.platform}
                    src={widget.url}
                    title={`StreamElements moderation widget - ${widget.platform}`}
                    aria-hidden="true"
                    tabIndex={-1}
                    className="wa-chat-moderation-widget"
                />
            ))}

            <div
                ref={containerRef}
                className="wa-chat-messages"
            >
                <AnimatePresence initial={false}>
                    {displayMessages.map(message => {
                        // Mensaje con aviso (canje, renovación, KICKs...): la burbuja con el color del evento.
                        const bubbleBackgroundColor = eventBubbleColor(
                            message.event,
                            message.isBroadcaster ? settings.broadcasterBubbleColor : settings.viewerBubbleColor
                        );

                        // En las burbujas con aviso el fondo es de brillo medio: el nombre, siempre legible.
                        const authorColor = message.event
                            ? getReadableAuthorColor(message.user.color || "#000000", bubbleBackgroundColor)
                            : getAuthorColor(message.user.color || "#000000", bubbleBackgroundColor);

                        return (
                            <motion.div
                                key={message.id}
                                ref={element => {
                                    setMessageRef(message.id, element);
                                }}
                                className="wa-chat-message"
                                style={{
                                    justifyContent: message.isBroadcaster ? "flex-end" : "flex-start"
                                }}
                                layout
                                initial={{
                                    opacity: 0,
                                    y: 30,
                                    scale: 0.96
                                }}
                                animate={{
                                    opacity: 1,
                                    y: 0,
                                    scale: 1
                                }}
                                exit={{
                                    opacity: 0,
                                    scale: 0.92
                                }}
                                transition={{
                                    layout: {
                                        duration: 0.35,
                                        ease: "easeOut"
                                    },
                                    opacity: {
                                        duration: 0.3,
                                        ease: "easeOut"
                                    },
                                    scale: {
                                        duration: 0.3,
                                        ease: "easeOut"
                                    },
                                    y: {
                                        duration: 0.35,
                                        ease: "easeOut"
                                    }
                                }}
                            >
                                {settings.custom.isCustom ? (
                                    <CustomOverlayRenderer
                                        type="wa-chat"
                                        settings={settings.custom}
                                        data={customChatData(message)}
                                        withStyle={false}
                                    />
                                ) : (
                                    <>
                                        <Bubble
                                            variant="secondary"
                                            align={message.isBroadcaster ? "end" : "start"}
                                            className="wa-chat-bubble"
                                            style={{
                                                opacity: message.isBroadcaster
                                                    ? settings.broadcasterBubbleOpacity
                                                    : settings.viewerBubbleOpacity
                                            }}
                                        >
                                            <BubbleContent
                                                className={
                                                    message.isBroadcaster
                                                        ? "wa-chat-bubble-content-broadcaster"
                                                        : "wa-chat-bubble-content"
                                                }
                                                style={
                                                    {
                                                        backgroundColor: bubbleBackgroundColor,
                                                        "--bubble-bg": bubbleBackgroundColor
                                                    } as CSSProperties
                                                }
                                            >
                                                <ChatEventHeader
                                                    event={message.event}
                                                    font={settings.messageStyle}
                                                    alone={isEventOnly(message)}
                                                />

                                                {!isEventOnly(message) && (
                                                    <>
                                                        <div className="wa-chat-author">
                                                            <SourceBadge
                                                                message={message}
                                                                className="wa-chat-badge"
                                                                height={
                                                                    message.isBroadcaster
                                                                        ? settings.broadcasterBadgeHeight
                                                                        : settings.viewerBadgeHeight
                                                                }
                                                            />

                                                            {message.badges?.map(badge =>
                                                                badge.imageUrl ? (
                                                                    <img
                                                                        key={badge.id}
                                                                        src={badge.imageUrl}
                                                                        alt=""
                                                                        className="wa-chat-badge"
                                                                        style={{
                                                                            height: message.isBroadcaster
                                                                                ? `${settings.broadcasterBadgeHeight}px`
                                                                                : `${settings.viewerBadgeHeight}px`
                                                                        }}
                                                                    />
                                                                ) : null
                                                            )}

                                                            <strong
                                                                style={{
                                                                    color: authorColor,
                                                                    fontSize: `${settings.authorStyle.fontSize}px`,
                                                                    lineHeight: `${settings.authorStyle.fontSize + 4}px`,
                                                                    fontFamily: settings.authorStyle.fontFamily,
                                                                    fontWeight: settings.authorStyle.fontWeight
                                                                }}
                                                            >
                                                                {message.user.displayName}
                                                            </strong>
                                                        </div>

                                                        <div
                                                            className="wa-chat-message-content"
                                                            style={{
                                                                fontSize: `${settings.messageStyle.fontSize}px`,
                                                                lineHeight: `${settings.messageStyle.fontSize + 4}px`,
                                                                fontFamily: settings.messageStyle.fontFamily,
                                                                fontWeight: settings.messageStyle.fontWeight,
                                                                color: settings.messageStyle.fontColor,
                                                                paddingTop: message.isEmoteType ? "5px" : "0px",
                                                                justifyContent: message.isEmoteType ? "center" : "flex-start"
                                                            }}
                                                        >
                                                            {message.fragments?.map((fragment, index) =>
                                                                fragment.type === "emote" ? (
                                                                    <img
                                                                        key={`${message.id}-fragment-${index}`}
                                                                        src={fragment.imageUrl}
                                                                        alt={fragment.text ?? ""}
                                                                        title={fragment.text ?? undefined}
                                                                        className="wa-chat-emote"
                                                                        style={{
                                                                            height: message.isEmoteType
                                                                                ? `${settings.emoteTypeImageHeight}px`
                                                                                : `${settings.imageHeight}px`
                                                                        }}
                                                                    />
                                                                ) : (
                                                                    <span key={`${message.id}-fragment-${index}`}>
                                                                        {fragment.text}
                                                                    </span>
                                                                )
                                                            )}
                                                        </div>
                                                    </>
                                                )}
                                            </BubbleContent>
                                        </Bubble>
                                    </>
                                )}
                            </motion.div>
                        );
                    })}
                </AnimatePresence>
            </div>
        </main>
    );
}
