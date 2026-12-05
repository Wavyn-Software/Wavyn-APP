// server/modules/alerts/services/AlertService.ts

import { randomUUID } from "node:crypto";

import AlertScheduler from "@/server/modules/alerts/AlertScheduler";
import manager from "@/server/infrastructure/websocket/manager";
import AlertRepository from "@/server/modules/alerts/repositories/AlertRepository";
import SettingsRepository from "@/server/modules/settings/SettingsRepository";

import { resolveAlertSettings } from "@/server/modules/alerts/resolvers/resolveAlertSettings";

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
    [StreamElementsEventType.Cheer]: { message: "" },
    [StreamElementsEventType.Redemption]: { reward: "Recompensa de prueba", rewardId: "test", cost: 1000, message: "" },
    [StreamElementsEventType.Kicks]: { kicks: 100, gift: "", message: "" }
};

class AlertService {
    private getSetting(platform: Platform, type: StreamElementsEventType, field: string) {
        return SettingsRepository.get(`streamelements.${platform}.${type}.${field}` as SettingsKey);
    }

    /**
     * Si un evento real debe mostrar alerta: el tipo está activado ("Activada") y la variante que le toca también (las
     * variantes se pueden desactivar, p. ej. una recompensa concreta de los puntos).
     */
    shouldAlert(platform: Platform, type: StreamElementsEventType, payload: unknown): boolean {
        if (this.getSetting(platform, type, "enabled") === "false") {
            return false;
        }

        const definition = getAlertDefinition(platform, type);

        if (!definition?.variantsRule) {
            return true;
        }

        return resolveAlertSettings(platform, definition, (payload ?? {}) as Record<string, unknown>, SettingsRepository).variantEnabled;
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
     *
     * @param createdAt hora del evento en la plataforma; por defecto, ahora.
     */
    create(
        platform: Platform,
        type: StreamElementsEventType,
        provider: string,
        payload: unknown,
        priority?: number,
        createdAt = Date.now()
    ) {
        if (!isTestAlertProvider(provider) && !this.shouldAlert(platform, type, payload)) {
            return null;
        }

        return this.enqueue(
            platform,
            type,
            provider,
            payload,
            priority ?? (Number(this.getSetting(platform, type, "priority")) || 0),
            createdAt
        );
    }

    private enqueue(
        platform: Platform,
        type: StreamElementsEventType,
        provider: string,
        payload: unknown,
        priority: number,
        createdAt = Date.now()
    ) {
        const id = randomUUID();

        AlertRepository.create({
            id,

            platform,

            type,

            provider,

            payload,

            status: AlertStatus.Pending,

            priority,

            created_at: createdAt,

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

    /**
     * Evento que siempre queda en el feed de actividad con un id propio (canjes de puntos, KICKs): si su alerta está
     * activada (y la variante que le toca también), entra en la cola del overlay como el resto de alertas.
     */
    createFeedEvent(platform: Platform, type: StreamElementsEventType, id: string, provider: string, payload: unknown, createdAt: number) {
        const alert = this.shouldAlert(platform, type, payload);

        AlertRepository.create({
            id,
            platform,
            type,
            provider,
            payload,
            // Sin alerta: solo en el feed, ya terminada y sin reproducir (started_at null: fuera del historial de alertas).
            status: alert ? AlertStatus.Pending : AlertStatus.Completed,
            priority: Number(this.getSetting(platform, type, "priority")) || 0,
            created_at: createdAt,
            started_at: null,
            finished_at: alert ? null : createdAt
        });

        this.notifyChanged();
    }

    /**
     * Evento pasado (recuperado de StreamElements cuando la app no estaba abierta): entra en el feed y el historial
     * con su fecha real, ya terminado, sin pasar por la cola del overlay.
     */
    createPast(platform: Platform, type: StreamElementsEventType, provider: string, payload: unknown, createdAt: number) {
        AlertRepository.create({
            id: randomUUID(),
            platform,
            type,
            provider,
            payload,
            status: AlertStatus.Completed,
            priority: Number(this.getSetting(platform, type, "priority")) || 0,
            created_at: createdAt,
            started_at: null,
            finished_at: createdAt
        });

        this.notifyChanged();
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

            alert.priority,

            // Sigue siendo el mismo evento: conserva su hora.
            alert.created_at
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
