// server/modules/streamelements/services/YouTubeChatProcessor.ts

import type { ChatMessage } from "@/shared/models/ChatMessage";
import { Platform } from "@/shared/platform/Platform";

import YouTubeEmoteService from "./YouTubeEmoteService";

class YouTubeChatProcessor {
    async process(data: any): Promise<ChatMessage | null> {
        const id = data.id;
        const author = data.authorDetails;

        if (!id || !author?.channelId) {
            return null;
        }

        const displayName = author.displayName ?? author.channelId;

        const text = data.snippet?.displayMessage ?? data.snippet?.textMessageDetails?.messageText ?? "";

        const fragments = await this.parseFragments(text);

        const message: ChatMessage = {
            id,
            platform: Platform.YouTube,

            user: {
                id: author.channelId,
                username: displayName,
                displayName,
                profileImageUrl: author.profileImageUrl
            },

            timestamp: data.snippet?.publishedAt ? new Date(data.snippet.publishedAt).getTime() : Date.now(),

            isSubscriber: author.isChatSponsor,
            isModerator: author.isChatModerator,
            isBroadcaster: author.isChatOwner,

            liveChatId: data.snippet?.liveChatId,

            fragments
        };

        return message;
    }

    private async parseFragments(text: string): Promise<NonNullable<ChatMessage["fragments"]>> {
        const fragments: NonNullable<ChatMessage["fragments"]> = [];

        const tokenRegex = /\S+/g;

        let lastIndex = 0;
        let textBuffer = "";

        for (const match of text.matchAll(tokenRegex)) {
            const token = match[0];
            const index = match.index ?? 0;

            /*
             * Todo lo que haya antes del token forma parte
             * del mismo fragmento de texto.
             */
            if (index > lastIndex) {
                textBuffer += text.slice(lastIndex, index);
            }

            const emoteName = this.getEmoteName(token);

            if (emoteName) {
                const emote = await YouTubeEmoteService.resolve(emoteName);

                if (emote) {
                    /*
                     * Primero guardamos el texto acumulado.
                     */
                    if (textBuffer) {
                        fragments.push({
                            type: "text",
                            text: textBuffer
                        });

                        textBuffer = "";
                    }

                    /*
                     * El emote queda como fragmento independiente.
                     */
                    fragments.push({
                        type: "emote",
                        id: `youtube:${emote.id}`,
                        text: emote.name,
                        imageUrl: emote.imageUrl
                    });

                    lastIndex = index + token.length;

                    continue;
                }
            }

            /*
             * No es un emote: lo añadimos al buffer.
             */
            textBuffer += token;

            lastIndex = index + token.length;
        }

        /*
         * Añadimos el texto restante.
         */
        if (lastIndex < text.length) {
            textBuffer += text.slice(lastIndex);
        }

        if (textBuffer) {
            fragments.push({
                type: "text",
                text: textBuffer
            });
        }

        return fragments;
    }

    private getEmoteName(token: string): string | null {
        if (!token.startsWith(":") || !token.endsWith(":")) {
            return null;
        }

        const name = token.slice(1, -1).trim();

        return name || null;
    }
}

export default new YouTubeChatProcessor();
