// src/app/(overlay)/wa-chat/page.tsx

"use client";

import { AnimatePresence, motion } from "framer-motion";

import { useCallback, useEffect, useRef } from "react";

import { Bubble, BubbleContent } from "@/components/ui/bubble";

import useChat from "@/hooks/useChat";

const EXIT_THRESHOLD = 10;

export default function WaChatOverlay() {
    const { messages, remove } = useChat();

    const containerRef = useRef<HTMLDivElement>(null);

    const messageRefs = useRef(new Map<string, HTMLDivElement>());

    const messagesRef = useRef(messages);

    useEffect(() => {
        messagesRef.current = messages;
    }, [messages]);

    const setMessageRef = useCallback((id: string, element: HTMLDivElement | null) => {
        if (element) {
            messageRefs.current.set(id, element);
        } else {
            messageRefs.current.delete(id);
        }
    }, []);

    useEffect(() => {
        let animationFrame = 0;
        let running = true;

        const checkPositions = () => {
            if (!running) {
                return;
            }

            const container = containerRef.current;

            if (container) {
                const containerRect = container.getBoundingClientRect();

                const topLimit = containerRect.top;

                for (const message of messagesRef.current) {
                    const element = messageRefs.current.get(message.id);

                    if (!element) {
                        continue;
                    }

                    const rect = element.getBoundingClientRect();

                    if (rect.top <= topLimit + EXIT_THRESHOLD) {
                        remove(message.id);
                    }
                }
            }

            animationFrame = requestAnimationFrame(checkPositions);
        };

        animationFrame = requestAnimationFrame(checkPositions);

        return () => {
            running = false;

            cancelAnimationFrame(animationFrame);
        };
    }, [remove]);

    console.log("Rendering WaChatOverlay with messages:", messages);

    return (
        <main
            className="overlay-root wa-chat"
            style={{
                position: "relative",
                width: "100%",
                height: "100%"
            }}
        >
            <div
                ref={containerRef}
                style={{
                    position: "absolute",
                    left: "20px",
                    right: "20px",
                    top: "20px",
                    bottom: "20px",
                    display: "flex",
                    flexDirection: "column",
                    justifyContent: "flex-end",
                    gap: "8px"
                }}
            >
                <AnimatePresence initial={false}>
                    {messages.map(message => (
                        <motion.div
                            key={message.id}
                            ref={element => {
                                setMessageRef(message.id, element);
                            }}
                            className="wa-chat-message"
                            style={{
                                width: "100%",
                                display: "flex",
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
                            <Bubble
                                variant="secondary"
                                align={message.isBroadcaster ? "end" : "start"}
                                className="wa-chat-bubble"
                            >
                                <BubbleContent
                                    className={
                                        message.isBroadcaster ? "wa-chat-bubble-content-broadcaster" : "wa-chat-bubble-content"
                                    }
                                >
                                    <div
                                        style={{
                                            display: "flex",
                                            alignItems: "center",
                                            gap: "5px",
                                            minHeight: "20px",
                                            marginBottom: "2px"
                                        }}
                                    >
                                        {message.badges?.map(badge =>
                                            badge.imageUrl ? (
                                                <img
                                                    key={badge.id}
                                                    src={badge.imageUrl}
                                                    alt=""
                                                    style={{
                                                        width: "18px",
                                                        height: "18px",
                                                        objectFit: "contain",
                                                        flexShrink: 0
                                                    }}
                                                />
                                            ) : null
                                        )}

                                        <strong
                                            style={{
                                                color: message.user.color,
                                                fontSize: "16px",
                                                lineHeight: "20px",
                                                fontWeight: 700
                                            }}
                                        >
                                            {message.user.displayName}
                                        </strong>
                                    </div>

                                    <div
                                        style={{
                                            display: "flex",
                                            alignItems: "center",
                                            flexWrap: "wrap",
                                            gap: "2px",
                                            fontSize: "15px",
                                            lineHeight: "28px",
                                            wordBreak: "break-word"
                                        }}
                                    >
                                        {message.fragments?.map((fragment, index) =>
                                            fragment.type === "emote" ? (
                                                <img
                                                    key={`${message.id}-fragment-${index}`}
                                                    src={fragment.imageUrl}
                                                    alt={fragment.text ?? ""}
                                                    title={fragment.text ?? undefined}
                                                    style={{
                                                        display: "inline-block",
                                                        width: message.isEmoteType ? "80px" : "28px",
                                                        height: message.isEmoteType ? "80px" : "28px",
                                                        objectFit: "contain",
                                                        flexShrink: 0,
                                                        verticalAlign: "middle"
                                                    }}
                                                />
                                            ) : (
                                                <span
                                                    key={`${message.id}-fragment-${index}`}
                                                    style={{
                                                        whiteSpace: "pre-wrap"
                                                    }}
                                                >
                                                    {fragment.text}
                                                </span>
                                            )
                                        )}
                                    </div>
                                </BubbleContent>
                            </Bubble>
                        </motion.div>
                    ))}
                </AnimatePresence>
            </div>
        </main>
    );
}
