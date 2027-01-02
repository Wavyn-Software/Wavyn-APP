//! The database of the app (%APPDATA%\Wavyn-APP\Database\application.db, SQLite in WAL mode): one connection, used one
//! query at a time. The prepared statements are cached by the connection.

use std::sync::Mutex;

use rusqlite::Connection;

use super::paths;

static DB: Mutex<Option<Connection>> = Mutex::new(None);

const SCHEMA: &[&str] = &[
    // 0001-initial
    "CREATE TABLE IF NOT EXISTS metadata (key TEXT PRIMARY KEY, value TEXT NOT NULL);",
    "CREATE TABLE IF NOT EXISTS settings (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL,
        type TEXT NOT NULL,
        category TEXT NOT NULL,
        updated_at INTEGER NOT NULL
    );",
    "CREATE TABLE IF NOT EXISTS alerts (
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
        PRIMARY KEY (provider, type)
    );
    CREATE TABLE IF NOT EXISTS external_events (
        provider TEXT NOT NULL,
        platform TEXT NOT NULL,
        type TEXT NOT NULL,
        event_id TEXT NOT NULL,
        created_at INTEGER NOT NULL,
        PRIMARY KEY (provider, platform, type, event_id)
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
    );",
    // 0002-alert-indexes: the next pending alert (scheduler); the paged history and its cleanup
    "CREATE INDEX IF NOT EXISTS idx_alerts_queue ON alerts (status, priority DESC, created_at);",
    "CREATE INDEX IF NOT EXISTS idx_alerts_history ON alerts (status, finished_at DESC);",
    // 0003-alert-feed-index: the activity feed, newest first
    "CREATE INDEX IF NOT EXISTS idx_alerts_created ON alerts (created_at DESC);",
    // 0004-moderation-log: the moderation actions on each user of the chat
    "CREATE TABLE IF NOT EXISTS moderation_log (
        id TEXT PRIMARY KEY,
        platform TEXT NOT NULL,
        action TEXT NOT NULL,
        user_id TEXT NOT NULL,
        moderator TEXT,
        seconds INTEGER,
        detail TEXT,
        created_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_moderation_log_user ON moderation_log (platform, user_id, created_at DESC);",
    // 0005-moderation-log-history: the history of the channel, newest first (and the name of the user, added_columns)
    "CREATE INDEX IF NOT EXISTS idx_moderation_log_created ON moderation_log (created_at DESC);",
];

/// The columns added to existing tables: SQLite has no ADD COLUMN IF NOT EXISTS.
const ADDED_COLUMNS: &[(&str, &str, &str)] = &[
    // 0005-moderation-log-history
    ("moderation_log", "user_name", "TEXT"),
];

fn has_column(db: &Connection, table: &str, column: &str) -> rusqlite::Result<bool> {
    let mut statement = db.prepare(&format!("PRAGMA table_info({table})"))?;
    let names = statement.query_map([], |row| row.get::<_, String>(1))?;
    for name in names {
        if name? == column {
            return Ok(true);
        }
    }
    Ok(false)
}

fn open() -> rusqlite::Result<Connection> {
    let connection = Connection::open(paths::database().join("application.db"))?;
    connection.pragma_update_and_check(None, "journal_mode", "WAL", |_| Ok(()))?;
    connection.pragma_update(None, "foreign_keys", "ON")?;
    connection.set_prepared_statement_cache_capacity(128);
    Ok(connection)
}

/// Runs `run` with the connection (opened on first use).
pub fn with<R>(run: impl FnOnce(&Connection) -> rusqlite::Result<R>) -> rusqlite::Result<R> {
    let mut guard = DB.lock().unwrap_or_else(|e| e.into_inner());
    if guard.is_none() {
        *guard = Some(open()?);
    }
    run(guard.as_ref().expect("database"))
}

/// An empty one, in memory.
#[cfg(test)]
pub fn init_test() {
    let db = Connection::open_in_memory().unwrap();
    for sql in SCHEMA {
        db.execute_batch(sql).unwrap();
    }
    *DB.lock().unwrap() = Some(db);
}

/// Like `with`, with the connection mutable (transactions).
pub fn with_mut<R>(
    run: impl FnOnce(&mut Connection) -> rusqlite::Result<R>,
) -> rusqlite::Result<R> {
    let mut guard = DB.lock().unwrap_or_else(|e| e.into_inner());
    if guard.is_none() {
        *guard = Some(open()?);
    }
    run(guard.as_mut().expect("database"))
}

/// Applies the schema (everything is IF NOT EXISTS: also after importing an old backup).
pub fn init() -> rusqlite::Result<()> {
    with(|db| {
        for sql in SCHEMA {
            db.execute_batch(sql)?;
        }
        for (table, column, kind) in ADDED_COLUMNS {
            if !has_column(db, table, column)? {
                db.execute_batch(&format!("ALTER TABLE {table} ADD COLUMN {column} {kind};"))?;
            }
        }
        Ok(())
    })?;
    tracing::info!("SQLite inicializada.");
    Ok(())
}

/// Closes the connection, folding the WAL into the database.
pub fn close() {
    let mut guard = DB.lock().unwrap_or_else(|e| e.into_inner());
    if let Some(connection) = guard.take() {
        if let Err(e) = connection.query_row("PRAGMA wal_checkpoint(TRUNCATE)", [], |_| Ok(())) {
            tracing::error!("[Database] Error haciendo checkpoint del WAL: {e}");
        }
        let _ = connection.close();
    }
}

pub fn now_ms() -> i64 {
    std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|d| d.as_millis() as i64)
        .unwrap_or(0)
}
