// src/hooks/useOverlaySettings.ts

"use client";

import { type SetStateAction, useCallback, useEffect, useRef, useState } from "react";

import useSocket from "@/core/socket/useSocket";
import type { MessageType } from "@/shared/socket/MessageType";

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
    const skipNextSave = useRef(false);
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

            skipNextSave.current = true;
            setSettingsState((await response.json()) as T);

            loaded.current = true;
        } catch (error) {
            console.error(`[${label}] Error cargando configuración:`, error);
        } finally {
            setLoading(false);
        }
    }, [endpoint, label]);

    useEffect(() => {
        void load();

        return cancelPendingSave;
    }, [load, cancelPendingSave]);

    useEffect(() => {
        if (!loaded.current || loading) {
            return;
        }

        if (skipNextSave.current) {
            skipNextSave.current = false;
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
                    body: JSON.stringify(settings)
                });

                if (!response.ok) {
                    throw new Error(`No se pudo guardar la configuración de ${label}.`);
                }

                const data = (await response.json()) as { ok: boolean; settings: T };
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

            skipNextSave.current = true;
            setSettingsState(value);
        },
        [cancelPendingSave]
    );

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
        updateFromServer
    };
}

export type OverlaySettingsState<T extends object> = ReturnType<typeof useOverlaySettings<T>>;
