// src/lib/chat/chatCommands.ts

import { apiRequest } from "@wavyn/core/lib/api";

import type { SendPlatform } from "@/services/ChatSendService";

import type { Platform } from "@wavyn/core/shared/Platform";

export interface ChatCommand {
    /** Nombre sin la barra. */
    name: string;
    /** Lo que va detrás del nombre. */
    usage?: string;
    description: string;
    /** Otros nombres que también funcionan. */
    aliases?: string[];
}

/**
 * Comandos del campo del Multi Chat. Se hacen con la API de cada chat seleccionado; lo que Kick no deja hacer desde
 * otra aplicación (los modos del chat, vaciarlo) abre su chat.
 */
export const CHAT_COMMANDS: readonly ChatCommand[] = [
    { name: "title", usage: "<título>", description: "Cambia el título del directo", aliases: ["titulo"] },
    {
        name: "category",
        usage: "<categoría>",
        description: "Cambia la categoría del directo",
        aliases: ["game", "categoria"]
    },
    { name: "emotemode", usage: "on | off", description: "Chat solo con emotes (Twitch)", aliases: ["emoteonly"] },
    { name: "slow", usage: "[segundos] | off", description: "Modo lento, 30 s si no se indica (Twitch)" },
    { name: "followers", usage: "[10m, 1h, 1d...] | off", description: "Solo seguidores (Twitch)" },
    { name: "subscribers", usage: "on | off", description: "Solo suscriptores (Twitch)", aliases: ["subs"] },
    { name: "uniquechat", usage: "on | off", description: "Mensajes únicos (Twitch)" },
    { name: "shield", usage: "on | off", description: "Modo escudo (Twitch)" },
    { name: "clear", description: "Vacía el chat (Twitch)" },
    {
        name: "pin",
        usage: "[30s…30m] <mensaje>",
        description: "Envía y fija un mensaje; sin duración, hasta el final del directo (Twitch)",
        aliases: ["fijar"]
    },
    {
        name: "announcement",
        usage: "[blue | green | orange | purple] <mensaje>",
        description: "Anuncio destacado (Twitch; en Kick, como mensaje)",
        aliases: ["announce", "anuncio"]
    },
    { name: "clip", description: "Crea un clip de los últimos segundos (Twitch)" },
    { name: "marker", usage: "[nota]", description: "Marca este momento del directo (Twitch)" },
    { name: "shoutout", usage: "<canal>", description: "Recomienda otro canal (Twitch)", aliases: ["so"] },
    { name: "raid", usage: "<canal>", description: "Prepara una raid a otro canal (Twitch)" },
    { name: "unraid", description: "Cancela la raid (Twitch)" },
    {
        name: "commercial",
        usage: "[30 | 60 | 90 | 120 | 150 | 180]",
        description: "Pausa publicitaria (en Kick, de 7 a 90 s)",
        aliases: ["ad"]
    },
    { name: "warn", usage: "<usuario> <motivo>", description: "Advierte a un usuario (Twitch)" },
    { name: "vip", usage: "<usuario>", description: "Hace VIP a un usuario (Twitch)" },
    { name: "unvip", usage: "<usuario>", description: "Quita el VIP (Twitch)" },
    { name: "mod", usage: "<usuario>", description: "Hace moderador a un usuario (Twitch)" },
    { name: "unmod", usage: "<usuario>", description: "Quita el moderador (Twitch)" },
    { name: "timeout", usage: "<usuario> [duración] [motivo]", description: "Expulsa temporalmente, 10 min si no se indica" },
    { name: "ban", usage: "<usuario> [motivo]", description: "Banea a un usuario" },
    { name: "unban", usage: "<usuario>", description: "Quita el baneo o el timeout", aliases: ["untimeout"] }
];

export type AnnouncementColor = "primary" | "blue" | "green" | "orange" | "purple";

/** Colores de los anuncios de Twitch; el principal es el del canal. */
export const ANNOUNCEMENT_COLORS: readonly { color: AnnouncementColor; label: string; value: string }[] = [
    { color: "primary", label: "Color del canal", value: "#9146ff" },
    { color: "blue", label: "Azul", value: "#00b5d6" },
    { color: "green", label: "Verde", value: "#00db84" },
    { color: "orange", label: "Naranja", value: "#ffb31a" },
    { color: "purple", label: "Morado", value: "#c86bff" }
];

/** El texto es un comando ("//texto" se envía como mensaje "/texto"). */
export function isCommand(text: string) {
    return text.startsWith("/") && !text.startsWith("//");
}

/** Comandos que empiezan por lo escrito, mientras aún no hay espacio tras el nombre. */
export function suggestCommands(text: string): ChatCommand[] {
    if (!isCommand(text) || /\s/.test(text)) return [];

    const typed = text.slice(1).toLowerCase();

    return CHAT_COMMANDS.filter(
        command => command.name.startsWith(typed) || command.aliases?.some(alias => alias.startsWith(typed))
    );
}

export type CommandResult = {
    platform: Platform;
    success: boolean;
    message?: string;
    error?: string;
    /** Página donde hacerlo, si la plataforma no deja hacerlo desde aquí. */
    link?: string;
};

export async function runChatCommand(platforms: SendPlatform[], text: string): Promise<CommandResult[]> {
    const response = await apiRequest<{ results: CommandResult[] }>("/api/chat/command", {
        method: "POST",
        body: { platforms, text },
        fallbackError: "No se pudo ejecutar el comando."
    });

    return response.results;
}
