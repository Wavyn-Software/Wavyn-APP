// src/components/MultiChat/useUserCard.ts

import { useCallback, useEffect, useState } from "react";

import { apiRequest } from "@wavyn/core/lib/api";
import type { UserCardData } from "@wavyn/core/lib/chat/userCard";

import type { ChatMessage } from "@wavyn/core/shared/ChatMessage";

/** La ficha del usuario que se ha pulsado en el chat. */
export default function useUserCard() {
    const [message, setMessage] = useState<ChatMessage | null>(null);
    const [card, setCard] = useState<UserCardData | null>(null);

    useEffect(() => {
        setCard(null);

        if (!message) return;

        const { platform, user } = message;
        const params = new URLSearchParams({ platform, userId: user.id, username: user.username ?? "" });
        let active = true;

        void apiRequest<UserCardData>(`/api/chat/user?${params}`)
            .catch((error: unknown) => {
                console.warn("[MultiChatPanel] No se pudo cargar la ficha del usuario:", error);

                return { sanctions: [], messages: [] };
            })
            .then(result => active && setCard(result));

        return () => {
            active = false;
        };
    }, [message]);

    return { message, card, open: setMessage, close: useCallback(() => setMessage(null), []) };
}
