import Database from "../services/Database";

import { Alert } from "../database/models/Alert";

import AlertStatus from "../database/models/AlertStatus";

class AlertRepository {
    create(alert: Omit<Alert, "payload"> & { payload: unknown }) {
        Database.prepare(
            `
        INSERT INTO alerts(

            id,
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

            ?,?,?,?,?,?,?,?,?

        )

    `
        ).run(
            alert.id,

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

    get(id: string) {
        const row = Database.prepare(
            `

        SELECT *

        FROM alerts

        WHERE id=?

        LIMIT 1

    `
        ).get(id) as Alert | undefined;

        if (!row) return null;

        return {
            ...row,
            payload: JSON.parse(row.payload)
        };
    }

    nextPending() {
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
        ).get(AlertStatus.Pending) as Alert | undefined;

        if (!row) return null;

        return {
            ...row,

            payload: JSON.parse(row.payload)
        };
    }

    pending() {
        return Database.prepare(
            `

            SELECT *

            FROM alerts

            WHERE status=?

            ORDER BY

                priority DESC,

                created_at ASC

        `
        ).all(AlertStatus.Pending) as Alert[];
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
        ).run(
            AlertStatus.Playing,

            Date.now(),

            id
        );
    }

    playing() {
        return Database.prepare(
            `

            SELECT *

            FROM alerts

            WHERE status=?

            LIMIT 1

        `
        ).get(AlertStatus.Playing) as Alert | undefined;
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
        ).run(
            AlertStatus.Completed,

            Date.now(),

            id
        );
    }

    history(limit = 100) {
        return Database.prepare(
            `

            SELECT *

            FROM alerts

            WHERE status=?

            ORDER BY

                finished_at DESC

            LIMIT ?

        `
        ).all(
            AlertStatus.Completed,

            limit
        ) as Alert[];
    }
}
export default new AlertRepository();
