// src/routes/(overlay)/lineal-chat/page.tsx

import { AnimatePresence, motion } from "framer-motion";
import ChatEventBlock from "@/components/Chat/ChatEventBlock";
import SourceBadge from "@/components/Chat/SourceBadge";

import useModerationWidgets from "@/hooks/useModerationWidgets";
import useFont from "@/hooks/useFont";
import useOverlayChat from "@/hooks/useOverlayChat";

import { getAuthorColor } from "@wavyn/core/lib/colors";
import CustomOverlayRenderer, { CustomOverlayStyle } from "@/components/CustomOverlay/CustomOverlayRenderer";
import { hasMessage, isEventOnly } from "@/shared/models/ChatEventSettings";
import { customChatData } from "@/lib/customChatData";

export default function LinealChatOverlay() {
    const { messages, settings } = useOverlayChat("lineal-chat");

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

    const moderationWidgets = useModerationWidgets();

    return (
        <main className="overlay-root lineal-chat">
            {settings.custom.isCustom && (
                <CustomOverlayStyle
                    type="lineal-chat"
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
                    className="lineal-chat-moderation-widget"
                />
            ))}

            <div
                className={`lineal-chat-container lineal-chat-position-${settings.backgroundPosition}`}
                style={{
                    height: `${settings.backgroundHeight}px`
                }}
            >
                <div
                    className="lineal-chat-background"
                    style={{
                        backgroundColor: settings.backgroundColor,
                        opacity: settings.backgroundOpacity
                    }}
                />

                <div className="lineal-chat-messages">
                    {/*
                     * Los mensajes nuevos entran deslizándose desde la derecha (su
                     * propio ancho) mientras los anteriores se desplazan a la izquierda
                     * con la misma curva, como una cinta. Con "popLayout", los que
                     * caducan dejan su hueco al instante y el resto se recoloca suave.
                     */}
                    <AnimatePresence
                        initial={false}
                        mode="popLayout"
                    >
                        {messages.map(message => {
                            const authorColor = getAuthorColor(message.user.color || "#000000", settings.backgroundColor);

                            return (
                                <motion.div
                                    key={message.id}
                                    className="lineal-chat-message"
                                    layout="position"
                                    initial={{
                                        opacity: 0,
                                        x: "100%"
                                    }}
                                    animate={{
                                        opacity: 1,
                                        x: 0
                                    }}
                                    exit={{
                                        opacity: 0,
                                        x: -24,
                                        transition: {
                                            duration: 0.2,
                                            ease: "easeIn"
                                        }
                                    }}
                                    transition={{
                                        duration: 0.4,
                                        ease: [0.22, 1, 0.36, 1]
                                    }}
                                >
                                    {settings.custom.isCustom ? (
                                        <CustomOverlayRenderer
                                            type="lineal-chat"
                                            settings={settings.custom}
                                            data={customChatData(message)}
                                            withStyle={false}
                                        />
                                    ) : (
                                        <>
                                            {/* Mensaje con aviso (canje, renovación, KICKs...): en un bloque con el icono y el color del evento. */}
                                            <ChatEventBlock
                                                event={message.event}
                                                layout="inline"
                                                font={settings.messageStyle}
                                            >
                                                {!isEventOnly(message) && (
                                                    <>
                                                        <div className="lineal-chat-author">
                                                            <SourceBadge
                                                                message={message}
                                                                className="lineal-chat-badge"
                                                                height={settings.authorStyle.fontSize}
                                                            />

                                                            {message.badges?.map(badge =>
                                                                badge.imageUrl ? (
                                                                    <img
                                                                        key={badge.id}
                                                                        src={badge.imageUrl}
                                                                        alt=""
                                                                        className="lineal-chat-badge"
                                                                        style={{
                                                                            height: `${settings.authorStyle.fontSize}px`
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
                                                                {hasMessage(message) && ": "}
                                                            </strong>
                                                        </div>

                                                        <div
                                                            className="lineal-chat-message-content"
                                                            style={{
                                                                fontSize: `${settings.messageStyle.fontSize}px`,
                                                                lineHeight: `${settings.messageStyle.fontSize + 4}px`,
                                                                fontFamily: settings.messageStyle.fontFamily,
                                                                fontWeight: settings.messageStyle.fontWeight,
                                                                color: settings.messageStyle.fontColor
                                                            }}
                                                        >
                                                            {message.fragments?.map((fragment, index) =>
                                                                fragment.type === "emote" ? (
                                                                    <img
                                                                        key={`${message.id}-fragment-${index}`}
                                                                        src={fragment.imageUrl}
                                                                        alt={fragment.text ?? ""}
                                                                        title={fragment.text ?? undefined}
                                                                        className="lineal-chat-emote"
                                                                        style={{
                                                                            height: `${settings.imageHeight}px`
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
                                            </ChatEventBlock>
                                        </>
                                    )}
                                </motion.div>
                            );
                        })}
                    </AnimatePresence>
                </div>
            </div>
        </main>
    );
}
