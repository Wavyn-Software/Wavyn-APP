// src/components/MultiChat/useUserCard.ts

import useCoreUserCard, { type UserCardInfo } from "@wavyn/core/components/MultiChat/useUserCard";
import { apiRequest } from "@wavyn/core/lib/api";

/** La ficha del usuario (de Wavyn-Core): sus datos, sanciones y mensajes, en una sola petición a la app. */
export default function useUserCard() {
    return useCoreUserCard({
        loadInfo: ({ platform, user }) =>
            apiRequest<UserCardInfo>(
                `/api/chat/user?${new URLSearchParams({ platform, userId: user.id, username: user.username ?? "" })}`
            )
    });
}
