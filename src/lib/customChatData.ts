// src/lib/customChatData.ts

import type { ChatMessage } from "@wavyn/core/shared/ChatMessage";

function escapeHtml(value: string) {
    return value
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll('"', "&quot;")
        .replaceAll("'", "&#39;");
}

/**
 * Los datos de un mensaje para el código personalizado de los chats: el mensaje tal cual, `text` (el texto plano, también
 * en `message`), los del usuario (`author`, `username`, `color` y `avatar`), `notice` (el del aviso),
 * `messageHtml` (el texto escapado y los emotes como `<img class="emote">`), `badgesHtml` y `time` (HH:MM).
 */
export function customChatData(message: ChatMessage): Record<string, unknown> {
    const fragments = message.fragments ?? [];

    const messageHtml = fragments
        .map(fragment =>
            fragment.type === "emote" && fragment.imageUrl
                ? `<img class="emote" src="${escapeHtml(fragment.imageUrl)}" alt="${escapeHtml(fragment.text)}">`
                : escapeHtml(fragment.text)
        )
        .join("");

    const badgesHtml = (message.badges ?? [])
        .filter(badge => badge.imageUrl)
        .map(badge => `<img class="badge" src="${escapeHtml(badge.imageUrl ?? "")}" alt="">`)
        .join("");

    const text = fragments.map(fragment => fragment.text).join("");
    const date = new Date(message.timestamp);

    return {
        ...message,
        author: message.user.displayName,
        username: message.user.username,
        color: message.user.color ?? "",
        avatar: message.user.profileImageUrl ?? "",
        notice: message.event?.text ?? "",
        text,
        message: text,
        messageHtml,
        badgesHtml,
        time: `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`
    };
}
