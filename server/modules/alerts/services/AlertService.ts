// server/modules/alerts/services/AlertService.ts

import { randomUUID } from "node:crypto";

import AlertScheduler from "@/server/modules/alerts/AlertScheduler";
import manager from "@/server/infrastructure/websocket/manager";
import AlertRepository from "@/server/modules/alerts/repositories/AlertRepository";
import SettingsRepository from "@/server/modules/settings/SettingsRepository";

import { getAlertDefinition } from "@/shared/alerts/AlertRegistry";
import { ALERT_THRESHOLD_MINIMUMS } from "@/shared/alerts/AlertThresholds";
import StreamElementsEventType from "@/shared/alerts/StreamElementsEventType";
import { isTestAlertProvider } from "@/shared/models/Alert";
import AlertStatus from "@/shared/models/AlertStatus";
import type { Platform } from "@/shared/platform/Platform";
import type { SettingsKey } from "@/shared/settings/SettingsKey";
import { MessageType } from "@/shared/socket/MessageType";

/**
 * Valores por defecto del payload de las alertas de prueba del panel.
 */
const TEST_PAYLOAD_DEFAULTS: Partial<Record<StreamElementsEventType, Record<string, unknown>>> = {
    [StreamElementsEventType.Subscribe]: { months: 1, tier: "", message: "" },
    [StreamElementsEventType.SubscribePrime]: { months: 1, tier: "1", message: "" },
    [StreamElementsEventType.Tip]: { message: "" },
    [StreamElementsEventType.Cheer]: { message: "" }
};

class AlertService {
    private getSetting(platform: Platform, type: StreamElementsEventType, field: string) {
        return SettingsRepository.get(`streamelements.${platform}.${type}.${field}` as SettingsKey);
    }

    private notifyChanged() {
        manager.broadcast({
            type: MessageType.AlertsUpdated,

            data: {}
        });

        AlertScheduler.notify();
    }

    /**
     * Encola una alerta. Las alertas reales de un tipo desactivado ("Activada")
     * no se crean; las de prueba sí, para poder probarlas desde el panel.
     *
     * Si no se indica la prioridad, se usa la configurada para ese tipo de alerta.
     */
    create(platform: Platform, type: StreamElementsEventType, provider: string, payload: unknown, priority?: number) {
        if (!isTestAlertProvider(provider) && this.getSetting(platform, type, "enabled") === "false") {
            return null;
        }

        return this.enqueue(platform, type, provider, payload, priority ?? (Number(this.getSetting(platform, type, "priority")) || 0));
    }

    private enqueue(platform: Platform, type: StreamElementsEventType, provider: string, payload: unknown, priority: number) {
        const id = randomUUID();

        AlertRepository.create({
            id,

            platform,

            type,

            provider,

            payload,

            status: AlertStatus.Pending,

            priority,

            created_at: Date.now(),

            started_at: null,

            finished_at: null
        });

        this.notifyChanged();

        return id;
    }

    /**
     * Alerta de prueba enviada desde el panel. Respeta los mínimos
     * (bits, espectadores, cantidad...) de cada tipo de alerta.
     */
    createTest(type: StreamElementsEventType, data: Record<string, unknown> & { platform: Platform }) {
        const { platform, ...fields } = data;

        const payload: Record<string, unknown> = { ...TEST_PAYLOAD_DEFAULTS[type] };

        for (const [key, value] of Object.entries(fields)) {
            if (value !== undefined) {
                payload[key] = value;
            }
        }

        const field = getAlertDefinition(platform, type)?.variantsRule?.field;
        const value = field === undefined ? undefined : payload[field];

        if (typeof value === "number" && value < (ALERT_THRESHOLD_MINIMUMS[type] ?? 0)) {
            return null;
        }

        return this.create(platform, type, "DashboardTest", payload);
    }

    replay(id: string) {
        const alert = AlertRepository.get(id);

        if (!alert) {
            return null;
        }

        // Volver a reproducir es una acción explícita: no depende de "Activada".
        return this.enqueue(
            alert.platform,

            alert.type,

            alert.provider,

            alert.payload,

            alert.priority
        );
    }

    cancel(id: string) {
        const alert = AlertRepository.get(id);

        if (alert?.status !== AlertStatus.Pending) {
            return false;
        }

        const resolved = isTestAlertProvider(alert.provider)
            ? AlertRepository.removePending(id)
            : AlertRepository.completePending(id);

        if (!resolved) {
            return false;
        }

        this.notifyChanged();

        return true;
    }
}

export default new AlertService();
