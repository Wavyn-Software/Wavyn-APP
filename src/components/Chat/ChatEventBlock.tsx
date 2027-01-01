// src/components/Chat/ChatEventBlock.tsx

import type { CSSProperties, ReactNode } from "react";

import { CHAT_EVENT_COLORS, CHAT_EVENT_ICONS } from "@wavyn/core/lib/chat/chatEvents";

import type { ChatEvent } from "@wavyn/core/shared/ChatMessage";

interface EventFont {
    fontFamily: string;
    fontSize: number;
    fontWeight: number;
}

/** Encima de un mensaje, algo más pequeño que él. */
const getFontStyle = ({ fontFamily, fontSize, fontWeight }: EventFont, above: boolean): CSSProperties => ({
    fontFamily,
    fontSize: above ? Math.max(14, Math.round(fontSize * 0.8)) : fontSize,
    fontWeight
});

interface Props {
    /** Aviso del mensaje (suscripción, canje, bits, KICKs...). Sin aviso, el mensaje se muestra tal cual. */
    event?: ChatEvent;
    /** "stack": el aviso encima del mensaje; "inline": en la misma línea (Lineal Chat). */
    layout?: "stack" | "inline";
    className?: string;
    /** La letra de los mensajes de ese chat: el aviso va a juego. */
    font: EventFont;
    /** Sin él, solo el aviso. */
    children?: ReactNode;
}

/**
 * Mensajes con aviso en los overlays de chat (los que también salen en el chat de la plataforma: una renovación con
 * mensaje, un canje con texto, bits, KICKs...): dentro de un bloque con el icono del evento y relleno con su color.
 * Los mensajes normales se devuelven sin cambios, con el mismo markup de siempre.
 */
export default function ChatEventBlock({ event, layout = "stack", className, font, children }: Readonly<Props>) {
    if (!event) {
        return <>{children}</>;
    }

    const Icon = CHAT_EVENT_ICONS[event.kind];

    return (
        <div
            className={["chat-event-block", `chat-event-block--${layout}`, `chat-event-block--${event.kind}`, className]
                .filter(Boolean)
                .join(" ")}
            style={{ "--chat-event-color": CHAT_EVENT_COLORS[event.kind] } as CSSProperties}
        >
            <div
                className="chat-event-block__header"
                style={getFontStyle(font, layout === "stack" && Boolean(children))}
            >
                <Icon
                    className="chat-event-block__icon"
                    aria-hidden="true"
                />

                <span className="chat-event-block__text">{event.text}</span>
            </div>

            {children && <div className="chat-event-block__body">{children}</div>}
        </div>
    );
}

/**
 * Solo la línea del aviso (icono + texto), para ponerla dentro de la burbuja del mensaje (Chat, WA-Chat).
 */
export function ChatEventHeader({
    event,
    font,
    alone
}: Readonly<{ event?: ChatEvent; font: EventFont; /** Sin mensaje debajo. */ alone: boolean }>) {
    if (!event) {
        return null;
    }

    const Icon = CHAT_EVENT_ICONS[event.kind];

    return (
        <div
            className={`chat-event-header chat-event-header--${event.kind}`}
            style={{ "--chat-event-color": CHAT_EVENT_COLORS[event.kind], ...getFontStyle(font, !alone) } as CSSProperties}
        >
            <Icon
                className="chat-event-block__icon"
                aria-hidden="true"
            />

            <span className="chat-event-header__text">{event.text}</span>
        </div>
    );
}

const HEX_COLOR = /^#([\da-f]{6})$/i;

/** Mezcla dos colores #RRGGBB (`amount` del primero). */
function mixHex(color: string, base: string, amount: number): string {
    const channels = (hex: string) => [0, 2, 4].map(index => Number.parseInt(hex.slice(1 + index, 3 + index), 16));
    const [a, b] = [channels(color), channels(base)];

    return `#${a
        .map((value, index) =>
            Math.round(value * amount + b[index] * (1 - amount))
                .toString(16)
                .padStart(2, "0")
        )
        .join("")}`;
}

/**
 * Relleno de la burbuja de un mensaje con aviso: el color del evento sobre el fondo de la burbuja. En hexadecimal, para
 * que el color del autor se pueda ajustar al fondo (getAuthorColor) como en el resto de mensajes.
 */
export function eventBubbleColor(event: ChatEvent | undefined, baseColor: string): string {
    if (!event) return baseColor;

    const color = CHAT_EVENT_COLORS[event.kind];

    return HEX_COLOR.test(color) && HEX_COLOR.test(baseColor)
        ? mixHex(color, baseColor, 0.55)
        : `color-mix(in srgb, ${color} 55%, ${baseColor})`;
}
