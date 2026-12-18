// shared/models/ChatModes.ts

/** Los modos del chat de Twitch (desktop/src/server/twitch.rs); null, desactivado. */
export interface ChatModes {
    /** Segundos entre los mensajes de cada usuario. */
    slow: number | null;
    /** Minutos que hay que llevar siguiendo el canal; 0, basta con seguirlo. */
    followers: number | null;
    subscribers: boolean;
    emotes: boolean;
    /** No deja repetir mensajes. */
    unique: boolean;
}

/** GET /api/twitch/chat-modes: sin los permisos de los modos, solo `needsReconnect`. */
export type ChatModesState = { needsReconnect: true } | { needsReconnect: false; modes: ChatModes; shield: boolean };
