// src/app/(overlay)/wa-chat/page.tsx

"use client";

import { AnimatePresence, motion } from "framer-motion";
import { useCallback, useEffect, useRef } from "react";

import useChat from "@/hooks/useChat";

import { Bubble, BubbleContent } from "@/components/ui/bubble";

const EXIT_THRESHOLD = 8;

export default function ChatOverlay() {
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

    return (
        <main
            className="overlay-root"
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
                            <Bubble variant="secondary">
                                <BubbleContent>
                                    <strong
                                        style={{
                                            display: "block",
                                            color: message.user.color,
                                            fontSize: "16px",
                                            lineHeight: "20px",
                                            marginBottom: "2px"
                                        }}
                                    >
                                        {message.user.displayName}
                                    </strong>

                                    <span
                                        style={{
                                            display: "block",
                                            fontSize: "15px",
                                            lineHeight: "20px",
                                            wordBreak: "break-word"
                                        }}
                                    >
                                        {message.fragments?.map(fragment => fragment.text).join("")}
                                    </span>
                                </BubbleContent>
                            </Bubble>
                        </motion.div>
                    ))}
                </AnimatePresence>
            </div>
        </main>
    );
}
