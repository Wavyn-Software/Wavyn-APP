// src/routes/(overlay)/chat/page.tsx

import { AnimatePresence, motion } from "framer-motion";
import { ChatEventHeader, eventBubbleColor } from "@/components/Chat/ChatEventBlock";
import SourceBadge from "@/components/Chat/SourceBadge";

import { Bubble, BubbleContent } from "@/components/ui/Bubble";

import useModerationWidgets from "@/hooks/useModerationWidgets";
import useOverlayChat from "@/hooks/useOverlayChat";
import useScrollingChatMessages from "@/hooks/useScrollingChatMessages";

import useFont from "@/hooks/useFont";

import { getAuthorColor } from "@wavyn/core/lib/colors";
import CustomOverlayRenderer, { CustomOverlayStyle } from "@/components/CustomOverlay/CustomOverlayRenderer";
import { hasMessage, isEventOnly } from "@/shared/models/ChatEventSettings";
import { customChatData } from "@/lib/customChatData";

export default function ChatOverlay() {
    const { messages, settings } = useOverlayChat("chat");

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

    const Position = (position: "left" | "center" | "right" = "left") => {
        switch (position) {
            case "left":
                return "flex-start";

            case "center":
                return "center";

            case "right":
                return "flex-end";

            default:
                return "flex-start";
        }
    };

    return (
        <main className="overlay-root chat">
            {settings.custom.isCustom && (
                <CustomOverlayStyle
                    type="chat"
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
                    className="chat-moderation-widget"
                />
            ))}

            <div
                ref={containerRef}
                className="chat-messages"
            >
                <AnimatePresence initial={false}>
                    {displayMessages.map(message => {
                        const bubbleBackgroundColor = message.isBroadcaster
                            ? settings.broadcasterBubbleColor
                            : settings.viewerBubbleColor;

                        const authorColor = getAuthorColor(message.user.color || "#000000", bubbleBackgroundColor);

                        return (
                            <motion.div
                                key={message.id}
                                ref={element => {
                                    setMessageRef(message.id, element);
                                }}
                                className="chat-message"
                                style={{
                                    alignItems: Position(settings.messageBubblePosition)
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
                                        type="chat"
                                        settings={settings.custom}
                                        data={customChatData(message)}
                                        withStyle={false}
                                    />
                                ) : (
                                    <>
                                        <div
                                            className="chat-bubbles"
                                            style={{
                                                alignItems: Position(
                                                    message.isBroadcaster
                                                        ? settings.broadcasterBubblePosition
                                                        : settings.viewerBubblePosition
                                                )
                                            }}
                                        >
                                            {!isEventOnly(message) && (
                                                <Bubble
                                                    variant="secondary"
                                                    className="chat-bubble chat-author-bubble"
                                                    style={{
                                                        opacity: message.isBroadcaster
                                                            ? settings.broadcasterBubbleOpacity
                                                            : settings.viewerBubbleOpacity,
                                                        zIndex: 1
                                                    }}
                                                >
                                                    <BubbleContent
                                                        className="chat-bubble-content"
                                                        style={{
                                                            backgroundColor: bubbleBackgroundColor
                                                        }}
                                                    >
                                                        <div className="chat-author">
                                                            <SourceBadge
                                                                message={message}
                                                                className="chat-badge"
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
                                                                        className="chat-badge"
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
                                                    </BubbleContent>
                                                </Bubble>
                                            )}

                                            <Bubble
                                                variant="secondary"
                                                className="chat-bubble chat-message-bubble"
                                                style={{
                                                    opacity: message.isBroadcaster
                                                        ? settings.broadcasterBubbleOpacity
                                                        : settings.viewerBubbleOpacity,
                                                    marginTop: isEventOnly(message) ? 0 : "-5px",
                                                    zIndex: -1
                                                }}
                                            >
                                                <BubbleContent
                                                    className="chat-bubble-content"
                                                    style={{
                                                        // Mensaje con aviso (canje, renovación, KICKs...): con el color del evento.
                                                        backgroundColor: eventBubbleColor(
                                                            message.event,
                                                            settings.messageBubbleColor
                                                        )
                                                    }}
                                                >
                                                    <ChatEventHeader
                                                        event={message.event}
                                                        font={settings.messageStyle}
                                                        alone={!hasMessage(message)}
                                                    />

                                                    {(!message.event || hasMessage(message)) && (
                                                        <div
                                                            className="chat-message-content"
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
                                                                        className="chat-emote"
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
                                                    )}
                                                </BubbleContent>
                                            </Bubble>
                                        </div>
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
