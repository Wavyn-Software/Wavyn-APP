// server/database/migrations/0003-alert-feed-index.ts

export default [
    // Feed de actividad: todas las alertas, de la más reciente a la más antigua.
    `
        CREATE INDEX IF NOT EXISTS idx_alerts_created
        ON alerts (created_at DESC);
    `
];
