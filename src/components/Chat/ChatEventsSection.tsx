// src/components/Chat/ChatEventsSection.tsx

import { ToggleLeft, ToggleRight } from "lucide-react";
import PanelSection from "@wavyn/core/components/Panel/PanelSection";
import ResetButton from "@wavyn/core/components/Panel/ResetButton";
import { platformColorStyle } from "@wavyn/core/lib/chat/platforms";
import { CHAT_EVENT_COLORS, CHAT_EVENT_ICONS } from "@wavyn/core/lib/chat/chatEvents";

import {
    CHAT_EVENT_KINDS_WITH_MESSAGE,
    CHAT_EVENT_KINDS_WITHOUT_MESSAGE,
    type ChatEventSettings,
    DEFAULT_CHAT_EVENT_SETTINGS
} from "@/shared/models/ChatEventSettings";
import type { ChatEventKind } from "@wavyn/core/shared/ChatMessage";

/** Nombre de cada tipo de aviso en la configuración. */
const EVENT_LABELS: Record<ChatEventKind, string> = {
    subscription: "Suscripciones",
    resubscription: "Renovaciones",
    gift: "Suscripciones regaladas",
    "community-gift": "Regalos a la comunidad",
    raid: "Raids",
    bits: "Bits",
    kicks: "KICKs",
    redemption: "Puntos",
    announcement: "Anuncios",
    other: "Otros avisos"
};

type Column = keyof ChatEventSettings;

const COLUMNS: { key: Column; title: string; description: string; kinds: ChatEventKind[] }[] = [
    {
        key: "withoutMessage",
        kinds: CHAT_EVENT_KINDS_WITHOUT_MESSAGE,
        title: "Eventos sin mensaje",
        description: "Salen en el chat como un mensaje sin contenido. Desactivados, no se muestran."
    },
    {
        key: "withMessage",
        // Sin los regalos de suscripciones ni los raids: nunca llevan mensaje.
        kinds: CHAT_EVENT_KINDS_WITH_MESSAGE,
        title: "Eventos con mensaje",
        description: "El mensaje sale dentro del evento. Desactivados, el mensaje sale como uno normal."
    }
];

interface Props {
    value: ChatEventSettings;
    onChange: (value: ChatEventSettings) => void;
}

/** Activa o desactiva todos los avisos de la columna (los que no aparecen en ella se quedan como estén). */
const setAll = (column: Record<ChatEventKind, boolean>, kinds: ChatEventKind[], enabled: boolean) => ({
    ...column,
    ...Object.fromEntries(kinds.map(kind => [kind, enabled]))
});

/**
 * Qué avisos del chat (suscripciones, canjes, KICKs...) se muestran en un chat: los que no llevan mensaje y los que sí,
 * cada columna independiente, con restablecer, activar todos y desactivar todos.
 */
export default function ChatEventsSection({ value, onChange }: Readonly<Props>) {
    const changeColumn = (column: Column, next: Record<ChatEventKind, boolean>) => onChange({ ...value, [column]: next });

    return (
        <PanelSection
            title="Eventos en el chat"
            description="Suscripciones, regalos, bits, KICKs, puntos... que aparecen en el chat, con y sin mensaje del usuario."
        >
            <div className="chat-events-settings">
                {COLUMNS.map(({ key, title, description, kinds }) => {
                    const column = { ...DEFAULT_CHAT_EVENT_SETTINGS[key], ...value[key] };

                    return (
                        <div
                            key={key}
                            className="chat-events-settings__column"
                        >
                            <div className="chat-events-settings__header">
                                <div>
                                    <h3>{title}</h3>
                                    <p>{description}</p>
                                </div>

                                <ResetButton
                                    value={column}
                                    defaultValue={DEFAULT_CHAT_EVENT_SETTINGS[key]}
                                    onReset={() => changeColumn(key, { ...DEFAULT_CHAT_EVENT_SETTINGS[key] })}
                                    label={`Restablecer ${title.toLowerCase()}`}
                                />
                            </div>

                            <div className="chat-events-settings__bulk">
                                <button
                                    type="button"
                                    className="panel-button"
                                    disabled={kinds.every(kind => column[kind])}
                                    onClick={() => changeColumn(key, setAll(column, kinds, true))}
                                >
                                    <ToggleRight size={14} />
                                    Activar todos
                                </button>

                                <button
                                    type="button"
                                    className="panel-button"
                                    disabled={kinds.every(kind => !column[kind])}
                                    onClick={() => changeColumn(key, setAll(column, kinds, false))}
                                >
                                    <ToggleLeft size={14} />
                                    Desactivar todos
                                </button>
                            </div>

                            {/* Cada evento, un botón que se activa y desactiva (como las plataformas), con su color. */}
                            <div className="panel-platforms panel-platforms--compact chat-events-settings__toggles">
                                {kinds.map(kind => {
                                    const Icon = CHAT_EVENT_ICONS[kind];

                                    return (
                                        <button
                                            key={kind}
                                            type="button"
                                            className={`panel-platform ${column[kind] ? "panel-platform--active" : ""}`}
                                            style={platformColorStyle(CHAT_EVENT_COLORS[kind])}
                                            aria-pressed={column[kind]}
                                            onClick={() => changeColumn(key, { ...column, [kind]: !column[kind] })}
                                        >
                                            <Icon size={15} />
                                            <span>{EVENT_LABELS[kind]}</span>
                                        </button>
                                    );
                                })}
                            </div>
                        </div>
                    );
                })}
            </div>
        </PanelSection>
    );
}
