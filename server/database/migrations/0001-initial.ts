// server/database/migrations/0001-initial.ts

export default [
    `
        CREATE TABLE IF NOT EXISTS metadata (
            key TEXT PRIMARY KEY,
            value TEXT NOT NULL
        );
    `,

    `
        CREATE TABLE IF NOT EXISTS settings (
            key TEXT PRIMARY KEY,
            value TEXT NOT NULL,
            type TEXT NOT NULL,
            category TEXT NOT NULL,
            updated_at INTEGER NOT NULL
        );
    `,

    `
        CREATE TABLE IF NOT EXISTS alerts (
            id TEXT PRIMARY KEY,
            platform TEXT NOT NULL,
            type TEXT NOT NULL,
            provider TEXT NOT NULL,
            payload TEXT NOT NULL,
            status TEXT NOT NULL,
            priority INTEGER NOT NULL DEFAULT 0,
            created_at INTEGER NOT NULL,
            started_at INTEGER,
            finished_at INTEGER
        );

        CREATE TABLE IF NOT EXISTS assets (
            id TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            type TEXT NOT NULL,
            mime TEXT NOT NULL,
            path TEXT NOT NULL,
            size INTEGER NOT NULL,
            created_at INTEGER NOT NULL
        );

        CREATE TABLE IF NOT EXISTS external_sync (
            provider TEXT NOT NULL,
            type TEXT NOT NULL,
            event_id TEXT NOT NULL,

            PRIMARY KEY (
                provider,
                type
            )
        );

        CREATE TABLE IF NOT EXISTS external_events (
            provider TEXT NOT NULL,
            platform TEXT NOT NULL,
            type TEXT NOT NULL,
            event_id TEXT NOT NULL,
            created_at INTEGER NOT NULL,

            PRIMARY KEY (
                provider,
                platform,
                type,
                event_id
            )
        );

        CREATE TABLE IF NOT EXISTS recovery_history (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            provider TEXT NOT NULL,
            platform TEXT NOT NULL,
            started_at INTEGER NOT NULL,
            finished_at INTEGER NOT NULL,
            duration INTEGER NOT NULL,
            total INTEGER NOT NULL,
            imported INTEGER NOT NULL,
            skipped INTEGER NOT NULL,
            success INTEGER NOT NULL,
            error TEXT
        );
    `
];
