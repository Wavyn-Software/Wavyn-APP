//! The backup of the settings page: a ZIP with the database (a consistent copy) and the assets, and its import, which
//! replaces the database in one transaction and restores the assets.

use crate::i18n::tr;
use std::io::{Read, Write};
use std::path::{Component, Path, PathBuf};

use rusqlite::params;

use super::{db, paths, streamelements};

const DATABASE_ENTRY: &str = "Wavyn-APP/Database/application.db";
const ASSETS_PREFIX: &str = "Wavyn-APP/Storage/Assets/";
/// The order the objects are created in: the tables first, then what depends on them.
const OBJECT_ORDER: [&str; 4] = ["table", "index", "trigger", "view"];

fn temp_directory() -> PathBuf {
    std::env::temp_dir().join("Wavyn-APP")
}

// ── Export ───────────────────────────────────────────────────────────────────────────────────────────────────────────

/// The ZIP of the backup, in memory.
pub fn export() -> anyhow::Result<Vec<u8>> {
    let directory = temp_directory().join("Database");
    std::fs::create_dir_all(&directory)?;
    // Not application.db itself: with WAL, the last changes can still be in application.db-wal
    let copy = directory.join(format!("export-{}.db", uuid::Uuid::new_v4()));
    let result = (|| {
        let mut zip = zip::ZipWriter::new(std::io::Cursor::new(Vec::new()));
        let options = zip::write::SimpleFileOptions::default()
            .compression_method(zip::CompressionMethod::Deflated)
            .compression_level(Some(9));
        let assets = paths::assets();
        if assets.is_dir() {
            add_directory(&mut zip, &assets, "Wavyn-APP/Storage/Assets", options)?;
        }
        db::with(|db| db.execute("VACUUM INTO ?", params![copy.to_string_lossy()]))?;
        zip.start_file(DATABASE_ENTRY, options)?;
        zip.write_all(&std::fs::read(&copy)?)?;
        anyhow::Ok(zip.finish()?.into_inner())
    })();
    if let Err(e) = std::fs::remove_file(&copy)
        && e.kind() != std::io::ErrorKind::NotFound
    {
        tracing::error!("[Storage] Error eliminando la copia temporal de SQLite: {e}");
    }
    result
}

fn add_directory(
    zip: &mut zip::ZipWriter<std::io::Cursor<Vec<u8>>>,
    directory: &Path,
    prefix: &str,
    options: zip::write::SimpleFileOptions,
) -> anyhow::Result<()> {
    zip.add_directory(format!("{prefix}/"), options)?;
    for entry in std::fs::read_dir(directory)? {
        let entry = entry?;
        let name = format!("{prefix}/{}", entry.file_name().to_string_lossy());
        if entry.file_type()?.is_dir() {
            add_directory(zip, &entry.path(), &name, options)?;
        } else {
            zip.start_file(name, options)?;
            zip.write_all(&std::fs::read(entry.path())?)?;
        }
    }
    Ok(())
}

/// `Wavyn-APP-<date>_<time>.zip`, in local time.
pub fn export_file_name() -> String {
    format!(
        "Wavyn-APP-{}.zip",
        chrono::Local::now().format("%Y-%m-%d_%H-%M-%S")
    )
}

// ── Import ───────────────────────────────────────────────────────────────────────────────────────────────────────────

/// Imports a backup (a ZIP exported from the settings): replaces the database and restores the assets.
pub fn import(zip: &[u8]) -> anyhow::Result<()> {
    let directory = temp_directory().join(uuid::Uuid::new_v4().to_string());
    let database = directory.join("Database").join("application.db");
    let assets = directory.join("Storage").join("Assets");
    let result = (|| {
        let has_assets = extract(zip, &database, &assets)?;
        replace_database(&database)?;
        // An old copy can lack tables or indexes added later: the current schema is applied again
        db::init()?;
        // The services that depend on the settings saved in SQLite
        streamelements::reconnect(None, false);
        // The assets are only restored if the database was imported
        if has_assets {
            copy_directory(&assets, &paths::assets())?;
        }
        anyhow::Ok(())
    })();
    if let Err(e) = std::fs::remove_dir_all(&directory)
        && e.kind() != std::io::ErrorKind::NotFound
    {
        tracing::error!("[Storage] Error eliminando el directorio temporal: {e}");
    }
    if let Err(e) = &result {
        tracing::error!("[Storage] Error importando almacenamiento: {e:#}");
    }
    result
}

/// Extracts the database and the assets of the ZIP to a temporary folder. Answers if there are assets.
fn extract(bytes: &[u8], database: &Path, assets: &Path) -> anyhow::Result<bool> {
    let mut archive = zip::ZipArchive::new(std::io::Cursor::new(bytes))?;
    let mut found_database = false;
    let mut has_assets = false;
    for index in 0..archive.len() {
        let mut entry = archive.by_index(index)?;
        let original = entry.name()?.to_string();
        let name = original.replace('\\', "/");
        if name == DATABASE_ENTRY {
            std::fs::create_dir_all(database.parent().unwrap_or(database))?;
            let mut data = Vec::new();
            entry.read_to_end(&mut data)?;
            std::fs::write(database, data)?;
            found_database = true;
        } else if let Some(relative) = name.strip_prefix(ASSETS_PREFIX)
            && !entry.is_dir()
        {
            let relative = Path::new(relative);
            // An entry with "../" never writes outside the temporary folder
            if relative.as_os_str().is_empty()
                || relative
                    .components()
                    .any(|c| !matches!(c, Component::Normal(_)))
            {
                anyhow::bail!(tr!(
                    "app.desktop.storage.theZipContainsAnInvalidPath",
                    original = original
                ));
            }
            let destination = assets.join(relative);
            std::fs::create_dir_all(destination.parent().unwrap_or(assets))?;
            let mut data = Vec::new();
            entry.read_to_end(&mut data)?;
            std::fs::write(destination, data)?;
            has_assets = true;
        }
    }
    if !found_database {
        anyhow::bail!(tr!(
            "app.desktop.storage.theZipDoesntContainTheApplicationDb"
        ));
    }
    Ok(has_assets)
}

fn copy_directory(from: &Path, to: &Path) -> std::io::Result<()> {
    std::fs::create_dir_all(to)?;
    for entry in std::fs::read_dir(from)? {
        let entry = entry?;
        let target = to.join(entry.file_name());
        if entry.file_type()?.is_dir() {
            copy_directory(&entry.path(), &target)?;
        } else {
            std::fs::copy(entry.path(), target)?;
        }
    }
    Ok(())
}

fn quote(identifier: &str) -> String {
    format!("\"{}\"", identifier.replace('"', "\"\""))
}

/// Replaces the content of the database with the one of `imported`, in one transaction: if something fails, nothing
/// changes.
fn replace_database(imported: &Path) -> anyhow::Result<()> {
    db::with_mut(|db| {
        db.execute(
            "ATTACH DATABASE ? AS imported",
            params![imported.to_string_lossy()],
        )?;
        // foreign_keys can't change inside a transaction
        db.pragma_update(None, "foreign_keys", "OFF")?;
        let result = (|| {
            let transaction = db.transaction()?;
            copy_schema_and_data(&transaction)?;
            transaction.commit()?;
            anyhow::Ok(())
        })();
        let _ = db.pragma_update(None, "foreign_keys", "ON");
        let _ = db.execute("DETACH DATABASE imported", []);
        Ok(result)
    })?
}

fn copy_schema_and_data(db: &rusqlite::Connection) -> anyhow::Result<()> {
    let imported: Vec<(String, String, String)> = db
        .prepare(
            "SELECT type, name, sql FROM imported.sqlite_master
             WHERE sql IS NOT NULL AND name NOT LIKE 'sqlite_%' ORDER BY name",
        )?
        .query_map([], |row| Ok((row.get(0)?, row.get(1)?, row.get(2)?)))?
        .collect::<rusqlite::Result<_>>()?;
    let of_type = |kind: &'static str| {
        imported
            .iter()
            .filter(move |(t, _, sql)| t == kind && !sql.is_empty())
    };

    // Everything of now is dropped in the reverse order of the dependencies
    for kind in OBJECT_ORDER.iter().rev() {
        let current: Vec<String> = db
            .prepare(
                "SELECT name FROM main.sqlite_master WHERE type = ? AND name NOT LIKE 'sqlite_%'",
            )?
            .query_map([kind], |row| row.get(0))?
            .collect::<rusqlite::Result<_>>()?;
        for name in current {
            db.execute_batch(&format!(
                "DROP {} IF EXISTS {}",
                kind.to_uppercase(),
                quote(&name)
            ))?;
        }
    }
    for (_, _, sql) in of_type("table") {
        db.execute_batch(sql)?;
    }
    for (_, name, _) in of_type("table") {
        let columns: Vec<String> = db
            .prepare(&format!("PRAGMA imported.table_info({})", quote(name)))?
            .query_map([], |row| row.get::<_, String>("name"))?
            .collect::<rusqlite::Result<_>>()?;
        if columns.is_empty() {
            continue;
        }
        let list = columns
            .iter()
            .map(|c| quote(c))
            .collect::<Vec<_>>()
            .join(", ");
        db.execute_batch(&format!(
            "INSERT INTO main.{table} ({list}) SELECT {list} FROM imported.{table}",
            table = quote(name)
        ))?;
    }
    // sqlite_sequence only exists if a table uses AUTOINCREMENT
    let has_sequence = db
        .prepare("SELECT 1 FROM imported.sqlite_master WHERE name = 'sqlite_sequence'")?
        .exists([])?;
    if has_sequence {
        let sequences: Vec<(String, i64)> = db
            .prepare("SELECT name, seq FROM imported.sqlite_sequence")?
            .query_map([], |row| Ok((row.get(0)?, row.get(1)?)))?
            .collect::<rusqlite::Result<_>>()?;
        for (name, seq) in sequences {
            db.execute(
                "UPDATE main.sqlite_sequence SET seq = ? WHERE name = ?",
                params![seq, name],
            )?;
        }
    }
    for kind in &OBJECT_ORDER[1..] {
        for (_, _, sql) in of_type(kind) {
            db.execute_batch(sql)?;
        }
    }
    let integrity: String = db.query_row("PRAGMA integrity_check", [], |row| row.get(0))?;
    if integrity != "ok" {
        anyhow::bail!(tr!(
            "app.desktop.storage.theIntegrityCheckFailed",
            integrity = integrity
        ));
    }
    let errors = db
        .prepare("PRAGMA foreign_key_check")?
        .query_map([], |_| Ok(()))?
        .count();
    if errors > 0 {
        anyhow::bail!(tr!(
            "app.desktop.storage.theForeignKeyCheckFoundErrors",
            errors = errors
        ));
    }
    Ok(())
}
