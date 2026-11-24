// shared/alerts/StreamElementsEventType.ts
enum StreamElementsEventType {
    Follow = "follow",
    Subscribe = "subscribe",
    Raid = "raid",
    Tip = "tip",
    Cheer = "cheer",
    SubscribeGifted = "subscribe-gifted",
    SubscribePrime = "subscribe-prime",
    /**
     * Puntos: canje de una recompensa (Twitch, Kick). Alerta con variantes por recompensa; los canjes con la alerta
     * desactivada solo aparecen en el feed de actividad.
     */
    Redemption = "redemption",
    /** KICKs regalados en Kick (webhook kicks.gifted). Alerta con variantes por cantidad, como los bits. */
    Kicks = "kicks",
    None = "none"
}

export default StreamElementsEventType;

export const EventsWithMessage = [
    StreamElementsEventType.Subscribe,
    StreamElementsEventType.Tip,
    StreamElementsEventType.Cheer,
    StreamElementsEventType.SubscribePrime,
    // Lo que escribe el usuario al canjear la recompensa.
    StreamElementsEventType.Redemption,
    // El mensaje que acompaña a los KICKs.
    StreamElementsEventType.Kicks
];
