// src/components/MultiChat/ChatModesSection.tsx

import { ExternalLink } from "lucide-react";
import { useCallback, useEffect, useState } from "react";

import { useToast } from "@wavyn/core/toast/ToastContext";
import { Switch } from "@wavyn/core/components/Panel/Fields";
import PanelSection from "@wavyn/core/components/Panel/PanelSection";
import ReconnectButton from "@/components/Layout/ReconnectButton";
import ConfirmModal from "@wavyn/core/components/ui/ConfirmModal";
import Select from "@wavyn/core/components/ui/Select";
import { apiRequest } from "@wavyn/core/lib/api";
import { formatDuration } from "@wavyn/core/lib/chat/userCard";
import openExternal from "@/lib/openExternal";

import type { ChatModes, ChatModesState } from "@wavyn/core/shared/ChatModes";
import { Platform } from "@wavyn/core/shared/Platform";

const SLOW_OPTIONS = [3, 5, 10, 20, 30, 60, 120];
const DEFAULT_SLOW = 30;

/** Minutos que hay que llevar siguiendo el canal. */
const FOLLOWER_OPTIONS = [0, 10, 30, 60, 1440, 10_080, 43_200, 129_600];
const DEFAULT_FOLLOWERS = 10;

/** Otro moderador puede cambiarlos desde Twitch: se vuelven a leer mientras se ven. */
const REFRESH_MS = 15_000;

const formatFollowers = (minutes: number) => (minutes === 0 ? "Todos los seguidores" : formatDuration(minutes * 60));

/** Las opciones, con la que está puesta aunque se haya elegido en otro sitio. */
const withCurrent = (options: number[], value: number) =>
    options.includes(value) ? options : [...options, value].sort((a, b) => a - b);

interface Limit {
    value: number;
    options: number[];
    format: (value: number) => string;
    onChange: (value: number) => void;
}

interface ModeProps {
    label: string;
    hint: string;
    active: boolean;
    disabled: boolean;
    onToggle: (active: boolean) => void;
    /** El tiempo del modo, si está activado. */
    limit?: Limit | null;
}

function Mode({ label, hint, active, disabled, onToggle, limit }: Readonly<ModeProps>) {
    return (
        <div className="chat-modes__mode">
            <Switch
                checked={active}
                disabled={disabled}
                onChange={onToggle}
                label={
                    <span className="chat-modes__text">
                        <strong>{label}</strong>
                        <small>{hint}</small>
                    </span>
                }
            />

            {limit && (
                <div className="chat-modes__limit">
                    <Select
                        value={String(limit.value)}
                        disabled={disabled}
                        options={withCurrent(limit.options, limit.value).map(value => ({
                            value: String(value),
                            label: limit.format(value)
                        }))}
                        onChange={value => limit.onChange(Number(value))}
                    />
                </div>
            )}
        </div>
    );
}

interface Props {
    /** Con la cuenta de Twitch conectada. */
    twitch: boolean;
    /** El canal de Kick, si está conectado. */
    kickChannel: string | null;
}

/**
 * Los modos del chat de Twitch: se ven y se cambian, los haya puesto quien los haya puesto. Kick no deja verlos ni
 * cambiarlos desde su API: se abre su chat, donde los cambian los moderadores.
 */
export default function ChatModesSection({ twitch, kickChannel }: Readonly<Props>) {
    const toast = useToast();

    const [state, setState] = useState<ChatModesState | null>(null);
    const [problem, setProblem] = useState<string | null>(null);
    const [saving, setSaving] = useState(false);
    const [confirmingShield, setConfirmingShield] = useState(false);

    const load = useCallback(async () => {
        try {
            setState(await apiRequest<ChatModesState>("/api/twitch/chat-modes"));
            setProblem(null);
        } catch (error) {
            setProblem(error instanceof Error ? error.message : "No se han podido leer los modos del chat.");
        }
    }, []);

    useEffect(() => {
        if (!twitch) return;

        void load();
        const interval = window.setInterval(() => void load(), REFRESH_MS);

        return () => window.clearInterval(interval);
    }, [twitch, load]);

    async function update(change: Partial<ChatModes> | { shield: boolean }) {
        setSaving(true);

        try {
            const result = await apiRequest<{ modes?: ChatModes; shield?: boolean }>("/api/twitch/chat-modes", {
                method: "PUT",
                body: change
            });

            setState(current =>
                current && !current.needsReconnect
                    ? { ...current, modes: result.modes ?? current.modes, shield: result.shield ?? current.shield }
                    : current
            );
        } catch (error) {
            console.error("[Multi-Chat] Error cambiando los modos del chat:", error);

            toast.error({
                title: "No se pudo cambiar el modo del chat",
                message: error instanceof Error ? error.message : "Error de Twitch."
            });
        } finally {
            setSaving(false);
            setConfirmingShield(false);
        }
    }

    const ready = state && !state.needsReconnect ? state : null;
    const { slow = null, followers = null, subscribers = false, emotes = false, unique = false } = ready?.modes ?? {};
    const disabled = saving || !ready;

    let notice: string | null = null;
    if (!twitch) notice = "Conecta Twitch en el inicio de Wavyn para ver y cambiar los modos de su chat.";
    else if (state?.needsReconnect) notice = "A la cuenta de Twitch le faltan los permisos de los modos del chat.";
    else if (problem) notice = problem;

    return (
        <>
            <PanelSection
                title="Twitch"
                description="Los cambios se aplican al momento, también si los ha puesto otro moderador."
            >
                {notice && <p className="chat-modes__notice">{notice}</p>}
                {twitch && state?.needsReconnect && (
                    <ReconnectButton
                        platform={Platform.Twitch}
                        onConnected={() => void load()}
                    />
                )}

                <div className="chat-modes">
                    <Mode
                        label="Modo lento"
                        hint="Espera entre los mensajes de cada usuario"
                        active={slow !== null}
                        disabled={disabled}
                        onToggle={active => void update({ slow: active ? DEFAULT_SLOW : null })}
                        limit={
                            slow === null
                                ? null
                                : {
                                      value: slow,
                                      options: SLOW_OPTIONS,
                                      format: formatDuration,
                                      onChange: value => void update({ slow: value })
                                  }
                        }
                    />

                    <Mode
                        label="Solo seguidores"
                        hint="Según el tiempo que lleven siguiendo el canal"
                        active={followers !== null}
                        disabled={disabled}
                        onToggle={active => void update({ followers: active ? DEFAULT_FOLLOWERS : null })}
                        limit={
                            followers === null
                                ? null
                                : {
                                      value: followers,
                                      options: FOLLOWER_OPTIONS,
                                      format: formatFollowers,
                                      onChange: value => void update({ followers: value })
                                  }
                        }
                    />

                    <Mode
                        label="Solo suscriptores"
                        hint="Los demás no pueden escribir"
                        active={subscribers}
                        disabled={disabled}
                        onToggle={value => void update({ subscribers: value })}
                    />

                    <Mode
                        label="Solo emotes"
                        hint="Los mensajes no pueden llevar texto"
                        active={emotes}
                        disabled={disabled}
                        onToggle={value => void update({ emotes: value })}
                    />

                    <Mode
                        label="Mensajes únicos"
                        hint="No deja repetir el mismo mensaje"
                        active={unique}
                        disabled={disabled}
                        onToggle={value => void update({ unique: value })}
                    />

                    <Mode
                        label="Modo escudo"
                        hint="Las restricciones que haya preparado el canal"
                        active={ready?.shield ?? false}
                        disabled={disabled}
                        onToggle={active => (active ? setConfirmingShield(true) : void update({ shield: false }))}
                    />
                </div>
            </PanelSection>

            {kickChannel && (
                <PanelSection
                    title="Kick"
                    description="Kick no deja cambiar los modos de su chat desde otras aplicaciones: se cambian en su propio chat."
                    actions={
                        <button
                            type="button"
                            className="panel-button"
                            onClick={() => void openExternal(`https://kick.com/popout/${encodeURIComponent(kickChannel)}/chat`)}
                        >
                            Abrir el chat de Kick
                            <ExternalLink size={13} />
                        </button>
                    }
                />
            )}

            <ConfirmModal
                open={confirmingShield}
                title="Activar el modo escudo"
                message="Se aplicarán a todo el chat las restricciones que el canal tenga preparadas en Twitch, hasta que se desactive."
                confirmText="Activar"
                loadingText="Activando..."
                loading={saving}
                onConfirm={() => void update({ shield: true })}
                onCancel={() => setConfirmingShield(false)}
            />
        </>
    );
}
