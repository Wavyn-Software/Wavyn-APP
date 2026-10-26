// server/cache/ChatCache.ts

import path from "node:path";

import Database from "better-sqlite3";

import type { ChatMessage } from "@/shared/models/ChatMessage";

import type { Platform } from "@/shared/platform/Platform";

import { DATABASE_PATH } from "@/server/infrastructure/path/appplicationPath";

interface MessageRow {
    message_json: string;
}

function parseRows(rows: MessageRow[]) {
    return rows.map(row => JSON.parse(row.message_json) as ChatMessage);
}

/**
 * Caché de los últimos mensajes de chat.
 *
 * Solo existe durante la vida del proceso: al arrancar se vacía.
 */
class ChatCache {
    private static readonly MAX_MESSAGES = 500;

    private readonly database: Database.Database;

    private readonly statements: ReturnType<ChatCache["prepareStatements"]>;

    constructor() {
        this.database = new Database(path.join(DATABASE_PATH, "chat-cache.db"));

        this.database.pragma("journal_mode = WAL");

        this.database.exec(`
            CREATE TABLE IF NOT EXISTS chat_messages (
                id TEXT NOT NULL,
                platform TEXT,
                user_id TEXT NOT NULL,
                message_json TEXT NOT NULL,
                created_at INTEGER NOT NULL
            );

            DELETE FROM chat_messages;

            -- El índice único ya cubre las búsquedas por id.
            DROP INDEX IF EXISTS idx_chat_messages_id;

            CREATE UNIQUE INDEX IF NOT EXISTS idx_chat_messages_unique_id ON chat_messages(id);
            CREATE INDEX IF NOT EXISTS idx_chat_messages_user_id ON chat_messages(user_id);
            CREATE INDEX IF NOT EXISTS idx_chat_messages_created_at ON chat_messages(created_at);
        `);

        this.statements = this.prepareStatements();
    }

    /*
     * Las sentencias se preparan una sola vez: `add` se ejecuta
     * con cada mensaje de chat.
     */
    private prepareStatements() {
        const db = this.database;

        return {
            insert: db.prepare(`
                INSERT OR IGNORE INTO chat_messages (id, platform, user_id, message_json, created_at)
                VALUES (@id, @platform, @userId, @messageJson, @createdAt)
            `),

            // Elimina todo lo anterior al mensaje número MAX_MESSAGES más reciente.
            trim: db.prepare(`
                DELETE FROM chat_messages
                WHERE rowid <= (
                    SELECT rowid FROM chat_messages ORDER BY rowid DESC LIMIT 1 OFFSET ?
                )
            `),

            get: db.prepare(`SELECT message_json FROM chat_messages WHERE id = ? LIMIT 1`),

            getAll: db.prepare(`SELECT message_json FROM chat_messages ORDER BY created_at ASC`),

            remove: db.prepare(`DELETE FROM chat_messages WHERE id = ? AND platform = ? RETURNING message_json`),

            removeById: db.prepare(`DELETE FROM chat_messages WHERE id = ? RETURNING message_json`),

            removeByUser: db.prepare(`DELETE FROM chat_messages WHERE platform = ? AND user_id = ? RETURNING message_json`),

            removeByUserId: db.prepare(`DELETE FROM chat_messages WHERE user_id = ? RETURNING message_json`),

            clear: db.prepare(`DELETE FROM chat_messages`)
        };
    }

    add(message: ChatMessage) {
        const result = this.statements.insert.run({
            id: message.id,
            platform: message.platform ?? null,
            userId: message.user.id,
            messageJson: JSON.stringify(message),
            createdAt: Date.now()
        });

        if (result.changes > 0) {
            this.statements.trim.run(ChatCache.MAX_MESSAGES);
        }
    }

    get(messageId: string): ChatMessage | null {
        const row = this.statements.get.get(messageId) as MessageRow | undefined;

        return row ? (JSON.parse(row.message_json) as ChatMessage) : null;
    }

    getAll(): ChatMessage[] {
        return parseRows(this.statements.getAll.all() as MessageRow[]);
    }

    remove(platform: Platform, messageId: string): ChatMessage | null {
        return parseRows(this.statements.remove.all(messageId, platform) as MessageRow[])[0] ?? null;
    }

    removeById(messageId: string): ChatMessage | null {
        return parseRows(this.statements.removeById.all(messageId) as MessageRow[])[0] ?? null;
    }

    removeByUser(platform: Platform, userId: string): ChatMessage[] {
        return parseRows(this.statements.removeByUser.all(platform, userId) as MessageRow[]);
    }

    removeByUserId(userId: string): ChatMessage[] {
        return parseRows(this.statements.removeByUserId.all(userId) as MessageRow[]);
    }

    clear() {
        this.statements.clear.run();
    }
}

export default new ChatCache();
