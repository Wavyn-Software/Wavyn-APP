// server/database/migrations/0002-alert-indexes.ts

export default [
    // Siguiente alerta pendiente (scheduler).
    `
        CREATE INDEX IF NOT EXISTS idx_alerts_queue
        ON alerts (status, priority DESC, created_at);
    `,

    // Historial paginado y su limpieza.
    `
        CREATE INDEX IF NOT EXISTS idx_alerts_history
        ON alerts (status, finished_at DESC);
    `
];
