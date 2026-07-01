export default [
    `
CREATE TABLE IF NOT EXISTS settings(

    key TEXT PRIMARY KEY,

    value TEXT NOT NULL,

    type TEXT NOT NULL,

    category TEXT NOT NULL,

    updated_at INTEGER NOT NULL

);
`,

    `
CREATE TABLE IF NOT EXISTS alerts(

    id TEXT PRIMARY KEY,

    type TEXT NOT NULL,

    payload TEXT NOT NULL,

    status TEXT NOT NULL,

    created_at INTEGER NOT NULL,

    started_at INTEGER,

    finished_at INTEGER

);
`
];
