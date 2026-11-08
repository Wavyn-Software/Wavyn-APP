// src/components/MultiChat/MultiChatMessage.tsx

"use client";

import { motion } from "framer-motion";
import { AlertTriangle, Ban, Clock, CornerUpLeft, type LucideIcon, Pin, Trash2 } from "lucide-react";

import PlatformBadge from "@/components/MultiChat/PlatformBadge";

import { canModerate, type ModerationAction } from "@/services/ChatModerationService";
import { canPin } from "@/services/ChatPinService";

import type { ChatMessage } from "@/shared/models/ChatMessage";

import { getAuthorColor } from "@/lib/colors";

const PANEL_BACKGROUND = "#0f141c";

const ACTIONS: { action: ModerationAction; icon: LucideIcon; label: string; userAction: boolean }[] = [
    { action: "ban", icon: Ban, label: "Banear a", userAction: true },
    { action: "timeout", icon: Clock, label: "Dar timeout a", userAction: true },
    { action: "warn", icon: AlertTriangle, label: "Advertir a", userAction: true },
    { action: "deleteMessage", icon: Trash2, label: "Eliminar mensaje de", userAction: false }
];


export const MESSAGE_ANIMATION = {
    layout: "position" as const,
    initial: { opacity: 0, y: 8 },
    animate: { opacity: 1, y: 0 },
    exit: { opacity: 0, y: -8 },
    transition: {
        opacity: { duration: 0.15 },
        y: { duration: 0.2, ease: "easeOut" as const },
        layout: { duration: 0.22, ease: "easeOut" as const }
    }
};

interface Props {
    message: ChatMessage;
    tooltip: (text: string) => object;
    onModerate: (action: ModerationAction, message: ChatMessage) => void;
    /** Fijar el mensaje en el chat (solo en las plataformas que lo permiten). */
    onPin?: (message: ChatMessage) => void;
    /** Responder al mensaje. */
    onReply?: (message: ChatMessage) => void;
    onOpenLink: (url: string) => void;
    onMouseEnter: () => void;
    onMouseLeave: () => void;
}

export default function MultiChatMessage({
    message,
    tooltip,
    onModerate,
    onPin,
    onReply,
    onOpenLink,
    onMouseEnter,
    onMouseLeave
}: Readonly<Props>) {
    const name = message.user.displayName;

    const actions = ACTIONS.filter(
        ({ action, userAction }) => (!userAction || !message.isBroadcaster) && canModerate(message.platform, action)
    );

    return (
        <motion.div
            {...MESSAGE_ANIMATION}
            className="multi-chat-panel__message"
            onMouseEnter={onMouseEnter}
            onMouseLeave={onMouseLeave}
        >
            <div className="multi-chat-panel__message-content">
                <div className="multi-chat-panel__author">
                    <div className="multi-chat-panel__message-moderation">
                        {actions.map(({ action, icon: Icon, label }) => (
                            <button
                                key={action}
                                className="multi-chat-panel__message-moderation-button"
                                type="button"
                                {...tooltip(`${label} ${name}`)}
                                onClick={() => onModerate(action, message)}
                            >
                                <Icon size={15} />
                            </button>
                        ))}

                        {onReply && (
                            <button
                                className="multi-chat-panel__message-moderation-button"
                                type="button"
                                {...tooltip(`Responder a ${name}`)}
                                onClick={() => onReply(message)}
                            >
                                <CornerUpLeft size={15} />
                            </button>
                        )}

                        {onPin && canPin(message.platform) && (
                            <button
                                className="multi-chat-panel__message-moderation-button"
                                type="button"
                                {...tooltip(`Fijar mensaje de ${name}`)}
                                onClick={() => onPin(message)}
                            >
                                <Pin size={15} />
                            </button>
                        )}
                    </div>

                    <PlatformBadge platform={message.platform} />

                    {message.source && (
                        <span
                            className="multi-chat-panel__source"
                            {...tooltip(`Chat compartido: mensaje del canal de ${message.source.displayName}`)}
                        >
                            {message.source.profileImageUrl ? (
                                <img
                                    src={message.source.profileImageUrl}
                                    alt={message.source.displayName}
                                />
                            ) : (
                                message.source.displayName.charAt(0).toUpperCase()
                            )}
                        </span>
                    )}

                    <div className="multi-chat-panel__separator" />

                    {message.badges?.map(badge =>
                        badge.imageUrl ? (
                            <img
                                key={badge.id}
                                src={badge.imageUrl}
                                alt=""
                                className="multi-chat-panel__badge"
                            />
                        ) : null
                    )}

                    <strong
                        className="multi-chat-panel__author-name"
                        style={{ color: getAuthorColor(message.user.color ?? "#000000", PANEL_BACKGROUND) }}
                    >
                        {name}:
                    </strong>
                </div>

                <div className="multi-chat-panel__message-text">
                    {message.fragments?.map((fragment, index) => {
                        const key = `${fragment.id}-${index}`;

                        switch (fragment.type) {
                            case "text":
                                return (
                                    <span
                                        key={key}
                                        className="multi-chat-panel__fragment"
                                    >
                                        {fragment.text}
                                    </span>
                                );

                            case "emote":
                                return (
                                    <img
                                        key={key}
                                        className="multi-chat-panel__fragment multi-chat-panel__fragment--emote"
                                        src={fragment.imageUrl}
                                        alt={fragment.id}
                                    />
                                );

                            case "link":
                                return (
                                    <button
                                        key={key}
                                        type="button"
                                        className="multi-chat-panel__fragment multi-chat-panel__fragment--link"
                                        onClick={() => onOpenLink(fragment.text)}
                                    >
                                        {fragment.text}
                                    </button>
                                );

                            default:
                                return null;
                        }
                    })}
                </div>
            </div>
        </motion.div>
    );
}
