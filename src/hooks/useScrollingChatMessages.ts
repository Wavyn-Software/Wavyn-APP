// src/hooks/useScrollingChatMessages.ts

"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import type { ChatMessage } from "@/shared/models/ChatMessage";

/** Margen (px) a partir del cual un mensaje se considera fuera por arriba. */
const EXIT_THRESHOLD = 10;

/**
 * Lista de mensajes de los overlays de chat con desplazamiento (Chat y WA-Chat).
 *
 * Los mensajes nuevos se añaden al final y, cuando uno sale por la parte
 * superior del contenedor, se oculta y no vuelve a entrar aunque siga en la
 * caché. Los que desaparecen de `messages` (moderación, limpiar...) se quitan.
 */
export default function useScrollingChatMessages(messages: ChatMessage[]) {
    const [displayMessages, setDisplayMessages] = useState<ChatMessage[]>([]);

    const hiddenMessageIds = useRef(new Set<string>());

    const containerRef = useRef<HTMLDivElement>(null);

    const messageRefs = useRef(new Map<string, HTMLDivElement>());

    const displayMessagesRef = useRef<ChatMessage[]>([]);

    useEffect(() => {
        displayMessagesRef.current = displayMessages;
    }, [displayMessages]);

    const setMessageRef = useCallback((id: string, element: HTMLDivElement | null) => {
        if (element) {
            messageRefs.current.set(id, element);
        } else {
            messageRefs.current.delete(id);
        }
    }, []);

    /*
     * Añade los mensajes nuevos y quita los que ya no están en `messages`.
     * Los ocultos (salieron por arriba) no vuelven a entrar.
     */
    useEffect(() => {
        const messageIds = new Set(messages.map(message => message.id));

        setDisplayMessages(current => {
            const kept = current.filter(message => messageIds.has(message.id) || hiddenMessageIds.current.has(message.id));

            const currentIds = new Set(kept.map(message => message.id));

            const newMessages = messages.filter(
                message => !currentIds.has(message.id) && !hiddenMessageIds.current.has(message.id)
            );

            if (newMessages.length === 0 && kept.length === current.length) {
                return current;
            }

            const nextMessages = [...kept, ...newMessages];

            displayMessagesRef.current = nextMessages;

            return nextMessages;
        });

        // Olvida los ocultos que ya no existen en la caché, para que el conjunto no crezca sin límite.
        for (const id of hiddenMessageIds.current) {
            if (!messageIds.has(id)) {
                hiddenMessageIds.current.delete(id);
            }
        }
    }, [messages]);

    /*
     * Detecta cuándo un mensaje sale por la parte superior.
     * Solo se quita de la lista visible; la caché no se toca.
     */
    useEffect(() => {
        let animationFrame = 0;
        let running = true;

        const checkPositions = () => {
            if (!running) {
                return;
            }

            const container = containerRef.current;

            if (container) {
                const topLimit = container.getBoundingClientRect().top;

                const messagesToHide: string[] = [];

                for (const message of displayMessagesRef.current) {
                    const element = messageRefs.current.get(message.id);

                    if (element && element.getBoundingClientRect().top <= topLimit + EXIT_THRESHOLD) {
                        messagesToHide.push(message.id);
                    }
                }

                if (messagesToHide.length > 0) {
                    for (const id of messagesToHide) {
                        hiddenMessageIds.current.add(id);
                    }

                    const idsToHide = new Set(messagesToHide);

                    setDisplayMessages(current => {
                        const nextMessages = current.filter(message => !idsToHide.has(message.id));

                        displayMessagesRef.current = nextMessages;

                        return nextMessages;
                    });
                }
            }

            animationFrame = requestAnimationFrame(checkPositions);
        };

        animationFrame = requestAnimationFrame(checkPositions);

        return () => {
            running = false;

            cancelAnimationFrame(animationFrame);
        };
    }, []);

    return { displayMessages, containerRef, setMessageRef };
}
