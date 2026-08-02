export default [
    `
CREATE TABLE IF NOT EXISTS metadata(

    key TEXT PRIMARY KEY,

    value TEXT NOT NULL

);
`,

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

CREATE TABLE IF NOT EXISTS twitch_imports (
    provider TEXT NOT NULL,
    type TEXT NOT NULL,
    external_id TEXT NOT NULL,
    imported_at INTEGER NOT NULL,

    PRIMARY KEY(provider, type, external_id)
);
`
];
