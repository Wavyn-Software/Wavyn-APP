// src/hooks/useAlertVariant.ts

import { useCallback, useMemo } from "react";

import {
    createAlertVariant,
    duplicateAlertVariant,
    getAlertSettings,
    getAlertVariant,
    removeAlertVariant,
    saveAlertSettings,
    setRewardAlerts,
    updateAlertVariant
} from "@/shared/models/AlertSettingsStorage";

import type StreamElementsEventType from "@/shared/alerts/StreamElementsEventType";
import type { AlertSettingsVariant } from "@/shared/models/AlertSettingsVariant";
import type { Platform } from "@wavyn/core/shared/Platform";

interface UseAlertVariantOptions {
    platform: Platform;

    alertType: StreamElementsEventType;

    variantId: string;

    settings: Record<string, string>;

    setSettings: React.Dispatch<React.SetStateAction<Record<string, string>>>;
}

export default function useAlertVariant({
    platform,
    alertType,
    variantId,
    settings,
    setSettings
}: Readonly<UseAlertVariantOptions>) {
    const alertSettings = useMemo(() => getAlertSettings(platform, alertType, settings), [platform, alertType, settings]);

    const variant = useMemo(() => getAlertVariant(alertSettings, variantId), [alertSettings, variantId]);

    const update = useCallback(
        (changes: Partial<AlertSettingsVariant>) => {
            setSettings(current => {
                const currentSettings = getAlertSettings(platform, alertType, current);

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

                return saveAlertSettings(platform, alertType, current, updateAlertVariant(currentSettings, nextVariant));
            });
        },
        [platform, alertType, variantId, setSettings]
    );

    const create = useCallback(
        (conditions?: AlertSettingsVariant["conditions"]) => {
            const id = crypto.randomUUID();

            setSettings(current =>
                saveAlertSettings(
                    platform,
                    alertType,
                    current,
                    createAlertVariant(getAlertSettings(platform, alertType, current), id, conditions)
                )
            );

            return id;
        },
        [platform, alertType, setSettings]
    );

    const duplicate = useCallback(
        (sourceId: string, conditions?: AlertSettingsVariant["conditions"]) => {
            const id = crypto.randomUUID();

            setSettings(current =>
                saveAlertSettings(
                    platform,
                    alertType,
                    current,
                    duplicateAlertVariant(getAlertSettings(platform, alertType, current), sourceId, id, conditions)
                )
            );

            return id;
        },
        [platform, alertType, setSettings]
    );

    /** Puntos: si unas recompensas muestran alerta. */
    const changeRewardAlerts = useCallback(
        (rewardIds: readonly string[], on: boolean) => {
            setSettings(current =>
                saveAlertSettings(
                    platform,
                    alertType,
                    current,
                    setRewardAlerts(getAlertSettings(platform, alertType, current), rewardIds, on)
                )
            );
        },
        [platform, alertType, setSettings]
    );

    const remove = useCallback(
        (id: string) => {
            setSettings(current =>
                saveAlertSettings(
                    platform,
                    alertType,
                    current,
                    removeAlertVariant(getAlertSettings(platform, alertType, current), id)
                )
            );
        },
        [platform, alertType, setSettings]
    );

    return {
        settings: alertSettings,

        variants: [alertSettings.default, ...[...alertSettings.variants].sort((a, b) => a.threshold - b.threshold)],

        variant,

        update,
        create,
        duplicate,
        remove,
        changeRewardAlerts
    };
}
