// server/modules/alerts/repositories/AlertRepository.ts

import Database from "@/server/database/Database";

import type { AlertRow } from "@/server/database/models/AlertRow";
import type { Alert } from "@/shared/models/Alert";

import AlertStatus from "@/shared/models/AlertStatus";

export interface AlertFeedFilters {
    platforms?: string[];
    types?: string[];
    /** Texto a buscar en el usuario o el mensaje. */
    search?: string;
}

class AlertRepository {
    private static readonly MAX_HISTORY = 1000;

    private map(row: AlertRow): Alert {
        return {
            ...row,

            payload: JSON.parse(row.payload)
        };
    }

    create(alert: Omit<Alert, "payload"> & { payload: unknown }) {
        Database.prepare(
            `
        INSERT INTO alerts(
            id,
            platform,
            type,
            provider,
            payload,
            status,
            priority,
            created_at,
            started_at,
            finished_at
        )

        VALUES(
            ?,?,?,?,?,?,?,?,?,?
        )
        `
        ).run(
            alert.id,
            alert.platform,
            alert.type,
            alert.provider,
            JSON.stringify(alert.payload),
            alert.status,
            alert.priority,
            alert.created_at,
            alert.started_at,
            alert.finished_at
        );
    }

    /** Cambia el payload (p. ej. el estado de un canje en el feed). */
    updatePayload(id: string, payload: unknown) {
        const result = Database.prepare(
            `
            UPDATE alerts

            SET payload=?

            WHERE id=?
            `
        ).run(JSON.stringify(payload), id);

        return result.changes > 0;
    }

    get(id: string): Alert | null {
        const row = Database.prepare(
            `
            SELECT *

            FROM alerts

            WHERE id=?

            LIMIT 1
            `
        ).get(id) as AlertRow | undefined;

        if (!row) return null;

        return this.map(row);
    }

    nextPending(): Alert | null {
        const row = Database.prepare(
            `
            SELECT *

            FROM alerts

            WHERE status=?

            ORDER BY
                priority DESC,
                created_at ASC

            LIMIT 1
            `
        ).get(AlertStatus.Pending) as AlertRow | undefined;

        if (!row) return null;

        return this.map(row);
    }

    pending(): Alert[] {
        const rows = Database.prepare(
            `
            SELECT *

            FROM alerts

            WHERE status=?

            ORDER BY
                priority DESC,
                created_at ASC
            `
        ).all(AlertStatus.Pending) as AlertRow[];

        return rows.map(row => this.map(row));
    }

    completePending(id: string) {
        const result = Database.prepare(
            `
        UPDATE alerts

        SET
            status=?,
            finished_at=?

        WHERE id=?
          AND status=?
        `
        ).run(AlertStatus.Completed, Date.now(), id, AlertStatus.Pending);

        return result.changes > 0;
    }

    removePending(id: string) {
        const result = Database.prepare(
            `
            DELETE FROM alerts
            WHERE id=?
              AND status=?
            `
        ).run(id, AlertStatus.Pending);

        return result.changes > 0;
    }

    setPlaying(id: string) {
        Database.prepare(
            `
            UPDATE alerts

            SET
                status=?,
                started_at=?

            WHERE id=?
            `
        ).run(AlertStatus.Playing, Date.now(), id);
    }

    playing(): Alert | null {
        const row = Database.prepare(
            `
            SELECT *

            FROM alerts

            WHERE status=?

            LIMIT 1
            `
        ).get(AlertStatus.Playing) as AlertRow | undefined;

        if (!row) return null;

        return this.map(row);
    }

    setCompleted(id: string) {
        Database.prepare(
            `
            UPDATE alerts

            SET
                status=?,
                finished_at=?

            WHERE id=?
            `
        ).run(AlertStatus.Completed, Date.now(), id);

        this.pruneHistory();
    }

    /**
     * Mantiene solo las alertas completadas más recientes.
     */
    private pruneHistory() {
        Database.prepare(
            `
            DELETE FROM alerts

            WHERE status=?
              AND id NOT IN (
                  SELECT id FROM alerts
                  WHERE status=?
                  ORDER BY finished_at DESC
                  LIMIT ?
              )
            `
        ).run(AlertStatus.Completed, AlertStatus.Completed, AlertRepository.MAX_HISTORY);
    }

    remove(id: string) {
        Database.prepare(
            `
            DELETE FROM alerts

            WHERE id=?
            `
        ).run(id);
    }

    /** Historial de alertas reproducidas (sin los canjes de puntos ni los KICKs que no han mostrado alerta: solo están en el feed). */
    history(
        page = 1,

        limit = 20
    ): Alert[] {
        const safePage = Math.max(1, page);

        const safeLimit = Math.max(1, limit);

        const offset = (safePage - 1) * safeLimit;

        const rows = Database.prepare(
            `
            SELECT *

            FROM alerts

            WHERE status=?
              AND NOT (type IN ('redemption', 'kicks') AND started_at IS NULL)

            ORDER BY
                finished_at DESC

            LIMIT ?
            OFFSET ?
            `
        ).all(AlertStatus.Completed, safeLimit, offset) as AlertRow[];

        return rows.map(row => this.map(row));
    }

    historyCount(): number {
        const result = Database.prepare(
            `
            SELECT COUNT(*) AS total

            FROM alerts

            WHERE status=?
              AND NOT (type IN ('redemption', 'kicks') AND started_at IS NULL)
            `
        ).get(AlertStatus.Completed) as {
            total: number;
        };

        return result.total;
    }

    /**
     * Condición común del feed de actividad. Los filtros vacíos (`null`) no se aplican.
     * Las listas viajan como JSON para usar siempre la misma sentencia preparada.
     */
    private static readonly FEED_WHERE = `
        provider NOT IN ('DashboardTest', 'StreamElementsTest')
          AND (@platforms IS NULL OR platform IN (SELECT value FROM json_each(@platforms)))
          AND (@types IS NULL OR type IN (SELECT value FROM json_each(@types)))
          AND (
              @search IS NULL
              OR json_extract(payload, '$.user.displayName') LIKE @search ESCAPE '!'
              OR json_extract(payload, '$.user.username') LIKE @search ESCAPE '!'
              OR json_extract(payload, '$.message') LIKE @search ESCAPE '!'
          )
    `;

    private feedParams(filters: AlertFeedFilters) {
        const search = filters.search?.trim();

        return {
            // Sin lista no se filtra; una lista vacía no deja pasar nada.
            platforms: filters.platforms ? JSON.stringify(filters.platforms) : null,
            types: filters.types ? JSON.stringify(filters.types) : null,
            // Los comodines de LIKE escritos por el usuario se buscan literalmente.
            search: search ? `%${search.replace(/[!%_]/g, char => `!${char}`)}%` : null
        };
    }

    /**
     * Feed de actividad: alertas en cualquier estado, de la más reciente a la más antigua.
     */
    feed(filters: AlertFeedFilters, page = 1, limit = 25): Alert[] {
        const safeLimit = Math.max(1, limit);
        const offset = (Math.max(1, page) - 1) * safeLimit;

        const rows = Database.prepare(
            `
            SELECT *

            FROM alerts

            WHERE ${AlertRepository.FEED_WHERE}

            ORDER BY created_at DESC

            LIMIT @limit
            OFFSET @offset
            `
        ).all({ ...this.feedParams(filters), limit: safeLimit, offset }) as AlertRow[];

        return rows.map(row => this.map(row));
    }

    feedCount(filters: AlertFeedFilters): number {
        const result = Database.prepare(
            `
            SELECT COUNT(*) AS total

            FROM alerts

            WHERE ${AlertRepository.FEED_WHERE}
            `
        ).get(this.feedParams(filters)) as { total: number };

        return result.total;
    }

    /**
     * Número de alertas de cada tipo con el resto de filtros aplicados (para los filtros por tipo).
     */
    feedTypeCounts(filters: AlertFeedFilters): Record<string, number> {
        const rows = Database.prepare(
            `
            SELECT type, COUNT(*) AS total

            FROM alerts

            WHERE ${AlertRepository.FEED_WHERE}

            GROUP BY type
            `
        ).all(this.feedParams({ ...filters, types: undefined })) as { type: string; total: number }[];

        return Object.fromEntries(rows.map(row => [row.type, row.total]));
    }

    resetPlaying() {
        Database.prepare(
            `
        UPDATE alerts

        SET
            status=?,
            started_at=NULL,
            finished_at=NULL

        WHERE status=?
        `
        ).run(AlertStatus.Pending, AlertStatus.Playing);
    }
}

export default new AlertRepository();
