// server/modules/chat/ChatCache.ts

import type { ChatMessage } from "@/shared/models/ChatMessage";

import type { Platform } from "@/shared/platform/Platform";

/**
 * Caché en memoria de los últimos mensajes de chat.
 *
 * Solo la usa el proceso del servidor (los clientes la piden por el socket)
 * y se vacía al arrancar, así que no hace falta guardarla en disco.
 * Un `Map` conserva el orden de inserción: los más antiguos van primero.
 */
class ChatCache {
    private static readonly MAX_MESSAGES = 500;

    private readonly messages = new Map<string, ChatMessage>();

    add(message: ChatMessage) {
        if (this.messages.has(message.id)) {
            return;
        }

        this.messages.set(message.id, message);

        while (this.messages.size > ChatCache.MAX_MESSAGES) {
            const oldest = this.messages.keys().next().value;

            if (oldest === undefined) {
                break;
            }

            this.messages.delete(oldest);
        }
    }

    /** Sustituye un mensaje de la caché (p. ej. el estado de un canje). */
    update(messageId: string, update: (message: ChatMessage) => ChatMessage): ChatMessage | null {
        const message = this.messages.get(messageId);

        if (!message) {
            return null;
        }

        const updated = update(message);

        this.messages.set(messageId, updated);

        return updated;
    }

    get(messageId: string): ChatMessage | null {
        return this.messages.get(messageId) ?? null;
    }

    getAll(): ChatMessage[] {
        return [...this.messages.values()];
    }

    remove(platform: Platform, messageId: string): ChatMessage | null {
        const message = this.messages.get(messageId);

        if (message?.platform !== platform) {
            return null;
        }

        this.messages.delete(messageId);

        return message;
    }

    removeById(messageId: string): ChatMessage | null {
        const message = this.messages.get(messageId) ?? null;

        this.messages.delete(messageId);

        return message;
    }

    // Los canjes de puntos se quedan aunque se borren los mensajes del usuario (ban, timeout): siguen pudiéndose completar
    // o rechazar (devolviendo los puntos).
    removeByUser(platform: Platform, userId: string): ChatMessage[] {
        return this.removeWhere(message => message.platform === platform && message.user.id === userId && !message.event?.redemption);
    }

    removeByUserId(userId: string): ChatMessage[] {
        return this.removeWhere(message => message.user.id === userId && !message.event?.redemption);
    }

    clear() {
        this.messages.clear();
    }

    private removeWhere(predicate: (message: ChatMessage) => boolean): ChatMessage[] {
        const removed: ChatMessage[] = [];

        for (const [id, message] of this.messages) {
            if (predicate(message)) {
                removed.push(message);
                this.messages.delete(id);
            }
        }

        return removed;
    }
}

export default new ChatCache();
