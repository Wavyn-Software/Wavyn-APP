// server/cache/ChatCache.ts

import fs from "node:fs";

import path from "node:path";

import Database from "better-sqlite3";

import type { ChatMessage } from "@/shared/models/ChatMessage";

import type { Platform } from "@/shared/platform/Platform";

class ChatCache {
    private static readonly MAX_MESSAGES = 500;

    private readonly database: Database.Database;

    constructor() {
        const dataDirectory = path.resolve(process.cwd(), "data");

        fs.mkdirSync(dataDirectory, {
            recursive: true
        });

        const databasePath = path.join(dataDirectory, "chat-cache.db");

        this.database = new Database(databasePath);

        this.database.pragma("journal_mode = WAL");

        this.createTable();

        /*
         * La caché solo existe durante
         * la vida del proceso de Node.js.
         *
         * Al arrancar eliminamos cualquier
         * caché de una ejecución anterior.
         */
        this.clear();

        /*
         * El id del mensaje debe ser único dentro
         * de la caché.
         *
         * El clear() anterior garantiza que no
         * existan duplicados al crear el índice.
         */
        this.database.exec(`
            CREATE UNIQUE INDEX IF NOT EXISTS
                idx_chat_messages_unique_id
            ON chat_messages(id);
        `);
    }

    private createTable() {
        this.database.exec(`
            CREATE TABLE IF NOT EXISTS chat_messages (

                id TEXT NOT NULL,

                platform TEXT,

                user_id TEXT NOT NULL,

                message_json TEXT NOT NULL,

                created_at INTEGER NOT NULL

            );

            CREATE INDEX IF NOT EXISTS
                idx_chat_messages_id
            ON chat_messages(id);

            CREATE INDEX IF NOT EXISTS
                idx_chat_messages_user_id
            ON chat_messages(user_id);

            CREATE INDEX IF NOT EXISTS
                idx_chat_messages_created_at
            ON chat_messages(created_at);
        `);
    }

    add(message: ChatMessage) {
        const insert = this.database.prepare(`
            INSERT OR IGNORE INTO chat_messages (

                id,

                platform,

                user_id,

                message_json,

                created_at

            )
            VALUES (

                @id,

                @platform,

                @userId,

                @messageJson,

                @createdAt

            )
        `);

        insert.run({
            id: message.id,

            platform: message.platform ?? null,

            userId: message.user.id,

            messageJson: JSON.stringify(message),

            createdAt: Date.now()
        });

        this.limitMessages();
    }

    get(messageId: string): ChatMessage | null {
        const row = this.database
            .prepare(
                `
                SELECT message_json
                FROM chat_messages
                WHERE id = ?
                ORDER BY created_at DESC
                LIMIT 1
            `
            )
            .get(messageId) as
            | {
                  message_json: string;
              }
            | undefined;

        if (!row) {
            return null;
        }

        return JSON.parse(row.message_json) as ChatMessage;
    }

    getAll(): ChatMessage[] {
        const rows = this.database
            .prepare(
                `
                SELECT message_json
                FROM chat_messages
                ORDER BY created_at ASC
            `
            )
            .all() as Array<{
            message_json: string;
        }>;

        return rows.map(row => JSON.parse(row.message_json) as ChatMessage);
    }

    remove(platform: Platform, messageId: string): ChatMessage | null {
        const transaction = this.database.transaction(() => {
            const row = this.database
                .prepare(
                    `
                        SELECT
                            message_json
                        FROM chat_messages
                        WHERE id = ?
                          AND platform = ?
                        LIMIT 1
                    `
                )
                .get(messageId, platform) as
                | {
                      message_json: string;
                  }
                | undefined;

            if (!row) {
                return null;
            }

            this.database
                .prepare(
                    `
                        DELETE FROM chat_messages
                        WHERE id = ?
                          AND platform = ?
                    `
                )
                .run(messageId, platform);

            return JSON.parse(row.message_json) as ChatMessage;
        });

        return transaction();
    }

    removeById(messageId: string): ChatMessage | null {
        const transaction = this.database.transaction(() => {
            const row = this.database
                .prepare(
                    `
                        SELECT
                            message_json
                        FROM chat_messages
                        WHERE id = ?
                        ORDER BY created_at DESC
                        LIMIT 1
                    `
                )
                .get(messageId) as
                | {
                      message_json: string;
                  }
                | undefined;

            if (!row) {
                return null;
            }

            this.database
                .prepare(
                    `
                        DELETE FROM chat_messages
                        WHERE id = ?
                    `
                )
                .run(messageId);

            return JSON.parse(row.message_json) as ChatMessage;
        });

        return transaction();
    }

    removeByUser(platform: Platform, userId: string): ChatMessage[] {
        const transaction = this.database.transaction(() => {
            const rows = this.database
                .prepare(
                    `
                        SELECT
                            message_json
                        FROM chat_messages
                        WHERE platform = ?
                          AND user_id = ?
                        ORDER BY created_at ASC
                    `
                )
                .all(platform, userId) as Array<{
                message_json: string;
            }>;

            if (rows.length === 0) {
                return [];
            }

            this.database
                .prepare(
                    `
                        DELETE FROM chat_messages
                        WHERE platform = ?
                          AND user_id = ?
                    `
                )
                .run(platform, userId);

            return rows.map(row => JSON.parse(row.message_json) as ChatMessage);
        });

        return transaction();
    }

    removeByUserId(userId: string): ChatMessage[] {
        const transaction = this.database.transaction(() => {
            const rows = this.database
                .prepare(
                    `
                        SELECT
                            message_json
                        FROM chat_messages
                        WHERE user_id = ?
                        ORDER BY created_at ASC
                    `
                )
                .all(userId) as Array<{
                message_json: string;
            }>;

            if (rows.length === 0) {
                return [];
            }

            this.database
                .prepare(
                    `
                        DELETE FROM chat_messages
                        WHERE user_id = ?
                    `
                )
                .run(userId);

            return rows.map(row => JSON.parse(row.message_json) as ChatMessage);
        });

        return transaction();
    }

    clear() {
        this.database
            .prepare(
                `
                DELETE FROM chat_messages
            `
            )
            .run();
    }

    private limitMessages() {
        this.database
            .prepare(
                `
                DELETE FROM chat_messages
                WHERE rowid NOT IN (
                    SELECT rowid
                    FROM chat_messages
                    ORDER BY created_at DESC
                    LIMIT ?
                )
            `
            )
            .run(ChatCache.MAX_MESSAGES);
    }
}

export default new ChatCache();
