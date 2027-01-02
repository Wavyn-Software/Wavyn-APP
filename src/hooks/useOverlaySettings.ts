// src/hooks/useOverlaySettings.ts

import { type SetStateAction, useCallback, useEffect, useRef, useState } from "react";

import { t } from "@wavyn/core/i18n";
import useEvent from "@/core/events/useEvent";
import useSocket from "@/core/socket/useSocket";
import { OVERLAYS, type OverlayId, type OverlaySettingsOf } from "@/shared/overlays/OverlayRegistry";
import { MessageType } from "@/shared/socket/MessageType";

const AUTOSAVE_DELAY = 500;

export interface OverlaySettingsOptions<T> {
    /**
     * Se ejecuta con la respuesta del servidor después de cada guardado.
     */
    onSaved?: (settings: T) => void;

    /**
     * Si se indica, los ajustes guardados se envían por el socket
     * con este tipo de mensaje para que los overlays se actualicen.
     */
    broadcast?: MessageType;
}

export interface FieldBinding<V> {
    value: V;
    defaultValue: V;
    onChange: (value: V) => void;
}

interface OverlaySettingsConfig<T> {
    endpoint: string;
    defaults: T;
    label: string;
}

/**
 * Carga unos ajustes desde la API, los guarda automáticamente
 * (con debounce) cada vez que cambian y permite recibir
 * actualizaciones externas sin provocar un nuevo guardado.
 */
export default function useOverlaySettings<T extends object>(
    { endpoint, defaults, label }: OverlaySettingsConfig<T>,
    options: OverlaySettingsOptions<T> = {}
) {
    const { send } = useSocket();

    const [settings, setSettingsState] = useState<T>(defaults);

    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);

    const loaded = useRef(false);
    /*
     * Últimos ajustes que coinciden con los del servidor (serializados).
     * Solo se guarda si los ajustes actuales son distintos: así ni la carga
     * ni las actualizaciones externas provocan un guardado.
     */
    const persisted = useRef<string | null>(null);
    const saveTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);

    const optionsRef = useRef(options);

    useEffect(() => {
        optionsRef.current = options;
    });

    const cancelPendingSave = useCallback(() => {
        if (saveTimeout.current) {
            clearTimeout(saveTimeout.current);
            saveTimeout.current = null;
        }
    }, []);

    const load = useCallback(async () => {
        setLoading(true);

        try {
            const response = await fetch(endpoint, { cache: "no-store" });

            if (!response.ok) {
                return;
            }

            const data = (await response.json()) as T;

            persisted.current = JSON.stringify(data);
            setSettingsState(data);

            loaded.current = true;
        } catch (error) {
            console.error(`[${label}] Error cargando configuración:`, error);
        } finally {
            setLoading(false);
        }
    }, [endpoint, label]);

    useEffect(() => {
        // Carga del servidor: el estado cambia al llegar la respuesta.
        // eslint-disable-next-line react-hooks/set-state-in-effect
        void load();

        return cancelPendingSave;
    }, [load, cancelPendingSave]);

    useEffect(() => {
        if (!loaded.current || loading) {
            return;
        }

        const body = JSON.stringify(settings);

        if (body === persisted.current) {
            return;
        }

        cancelPendingSave();

        saveTimeout.current = setTimeout(async () => {
            saveTimeout.current = null;
            setSaving(true);

            try {
                const response = await fetch(endpoint, {
                    method: "PUT",
                    headers: { "Content-Type": "application/json" },
                    body
                });

                if (!response.ok) {
                    throw new Error(t("app.overlaySettings.couldntSaveTheSettings", { label }));
                }

                const data = (await response.json()) as { ok: boolean; settings: T };

                persisted.current = body;
                const { onSaved, broadcast } = optionsRef.current;

                onSaved?.(data.settings);

                if (broadcast) {
                    send({ type: broadcast, data: data.settings });
                }
            } catch (error) {
                console.error(`[${label}] Error guardando configuración:`, error);
            } finally {
                setSaving(false);
            }
        }, AUTOSAVE_DELAY);

        return cancelPendingSave;
    }, [settings, loading, endpoint, label, send, cancelPendingSave]);

    const setSettings = useCallback((value: SetStateAction<T>) => {
        setSettingsState(value);
    }, []);

    /**
     * Cambia una propiedad de primer nivel.
     */
    const change = useCallback(<K extends keyof T>(key: K, value: T[K]) => {
        setSettingsState(current => ({ ...current, [key]: value }));
    }, []);

    /**
     * Mezcla valores parciales dentro de una propiedad de tipo objeto.
     */
    const patch = useCallback(<K extends keyof T>(key: K, values: Partial<T[K]>) => {
        setSettingsState(current => ({ ...current, [key]: { ...current[key], ...values } }));
    }, []);

    /**
     * Devuelve `value`, `defaultValue` y `onChange` para enlazar un campo
     * del panel con una propiedad (o subpropiedad) de los ajustes.
     */
    function bind<K extends keyof T>(key: K): FieldBinding<T[K]>;
    function bind<K extends keyof T, S extends keyof T[K]>(key: K, subKey: S): FieldBinding<T[K][S]>;
    function bind(key: keyof T, subKey?: PropertyKey) {
        if (subKey === undefined) {
            return {
                value: settings[key],
                defaultValue: defaults[key],
                onChange: (value: unknown) => change(key, value as T[keyof T])
            };
        }

        const read = (source: T) => (source[key] as Record<PropertyKey, unknown>)[subKey];

        return {
            value: read(settings),
            defaultValue: read(defaults),
            onChange: (value: unknown) => patch(key, { [subKey]: value } as Partial<T[keyof T]>)
        };
    }

    const updateFromServer = useCallback(
        (value: T) => {
            cancelPendingSave();

            persisted.current = JSON.stringify(value);
            setSettingsState(value);
        },
        [cancelPendingSave]
    );

    /** Como `updateFromServer`, con solo lo que ha cambiado: lo que se esté editando aquí no se pierde. */
    const mergeFromServer = useCallback((changes: Partial<T>) => {
        if (persisted.current) persisted.current = JSON.stringify({ ...JSON.parse(persisted.current), ...changes });
        setSettingsState(current => ({ ...current, ...changes }));
    }, []);

    return {
        settings,
        defaults,
        setSettings,
        change,
        patch,
        bind,
        loading,
        saving,
        reload: load,
        updateFromServer,
        mergeFromServer
    };
}

export type OverlaySettingsState<T extends object> = ReturnType<typeof useOverlaySettings<T>>;

export interface OverlaySettingsOfOptions<T> extends Omit<OverlaySettingsOptions<T>, "broadcast"> {
    /** Envía los ajustes guardados por el socket para que el overlay se actualice. */
    broadcast?: boolean;
}

/**
 * Ajustes de un overlay del registro (`OVERLAYS`): endpoint, valores
 * por defecto y mensaje de actualización salen de su definición.
 */
export function useOverlaySettingsOf<K extends OverlayId>(
    overlay: K,
    options: OverlaySettingsOfOptions<OverlaySettingsOf<K>> = {}
) {
    const { endpoint, defaults, label, updatedMessage } = OVERLAYS[overlay];

    const state = useOverlaySettings<OverlaySettingsOf<K>>(
        { endpoint, defaults: defaults as OverlaySettingsOf<K>, label },
        { ...options, broadcast: options.broadcast ? updatedMessage : undefined }
    );

    // Un botón de fuera (un Stream Deck...) ha cambiado algo
    const { mergeFromServer } = state;
    useEvent<{ overlay: string; changes: Partial<OverlaySettingsOf<K>> }>(MessageType.OverlayChanged, event => {
        if (event.overlay === overlay) mergeFromServer(event.changes);
    });

    return state;
}
