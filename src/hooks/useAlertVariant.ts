// src/hooks/useAlertVariant.ts

"use client";

import { useCallback, useMemo } from "react";

import {
    createAlertVariant,
    duplicateAlertVariant,
    getAlertSettings,
    getAlertVariant,
    removeAlertVariant,
    saveAlertSettings,
    updateAlertVariant
} from "@/shared/models/AlertSettingsStorage";

import type { AlertSettingsVariant } from "@/shared/models/AlertSettingsVariant";

interface UseAlertVariantOptions {
    alertType: string;

    variantId: string;

    settings: Record<string, string>;

    setSettings: React.Dispatch<React.SetStateAction<Record<string, string>>>;
}

export default function useAlertVariant({ alertType, variantId, settings, setSettings }: Readonly<UseAlertVariantOptions>) {
    const alertSettings = useMemo(() => getAlertSettings(alertType, settings), [alertType, settings]);

    const variant = useMemo(() => getAlertVariant(alertSettings, variantId), [alertSettings, variantId]);

    const update = useCallback(
        (changes: Partial<AlertSettingsVariant>) => {
            setSettings(current => {
                const currentSettings = getAlertSettings(alertType, current);

                const currentVariant = getAlertVariant(currentSettings, variantId);

                const nextVariant = {
                    ...currentVariant,
                    ...changes
                };

                const hasChanges = Object.entries(changes).some(
                    ([key, value]) => currentVariant[key as keyof AlertSettingsVariant] !== value
                );

                if (!hasChanges) {
                    return current;
                }

                return saveAlertSettings(alertType, current, updateAlertVariant(currentSettings, nextVariant));
            });
        },
        [alertType, variantId, setSettings]
    );

    const create = useCallback(() => {
        const id = crypto.randomUUID();

        setSettings(current =>
            saveAlertSettings(alertType, current, createAlertVariant(getAlertSettings(alertType, current), id))
        );

        return id;
    }, [alertType, setSettings]);

    const duplicate = useCallback(
        (sourceId: string) => {
            const id = crypto.randomUUID();

            setSettings(current =>
                saveAlertSettings(alertType, current, duplicateAlertVariant(getAlertSettings(alertType, current), sourceId, id))
            );

            return id;
        },
        [alertType, setSettings]
    );

    const remove = useCallback(
        (id: string) => {
            setSettings(current =>
                saveAlertSettings(alertType, current, removeAlertVariant(getAlertSettings(alertType, current), id))
            );
        },
        [alertType, setSettings]
    );

    return {
        settings: alertSettings,
        variants: [alertSettings.default, ...[...alertSettings.variants].sort((a, b) => a.threshold - b.threshold)],

        variant,

        update,
        create,
        duplicate,
        remove
    };
}
