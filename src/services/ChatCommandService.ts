// src/services/ChatCommandService.ts

import { apiRequest } from "@wavyn/core/lib/api";
import type { ChatCommand, CommandResult } from "@wavyn/core/lib/chat/chatCommands";
import type { SendPlatform } from "@wavyn/core/lib/chat/send";

import { t } from "@wavyn/core/i18n";

/** Ejecuta un comando ya leído (en Wavyn-Core) con la cuenta conectada de cada plataforma. */
export async function runChatCommand(platforms: SendPlatform[], command: ChatCommand): Promise<CommandResult[]> {
    const response = await apiRequest<{ results: CommandResult[] }>("/api/chat/command", {
        method: "POST",
        body: { platforms, command },
        fallbackError: t("chatComposer.couldntRunTheCommand")
    });

    return response.results;
}
