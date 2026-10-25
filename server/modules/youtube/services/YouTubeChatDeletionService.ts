// server/modules/youtube/services/YouTubeChatDeletionService.ts

import path from "node:path";
import { fileURLToPath } from "node:url";

import * as grpc from "@grpc/grpc-js";
import * as protobuf from "protobufjs";

import EventBus from "@/server/core/events/EventBus";
import StreamElementsService from "@/server/modules/streamelements/services/StreamElementsService";
import { Platform } from "@/shared/platform/Platform";
import { MessageType } from "@/shared/socket/MessageType";

interface YouTubeModerationDeleteMessage {
    type: "delete-message";
    messageId: string;
    broadcast: string;
    platform: Platform;
}

interface StreamListRequest {
    live_chat_id: string;
    part: string[];
    page_token?: string;
}

interface StreamListMessage {
    id?: string;
    snippet?: {
        type?: number;
    };
}

interface StreamListResponse {
    next_page_token?: string;
    items?: StreamListMessage[];
}

class YouTubeChatDeletionService {
    private static readonly MAX_CACHED_MESSAGES = 200;

    private running = false;

    private abortController: AbortController | null = null;

    private accessToken: string | null = null;

    private expiresAt: number | null = null;

    private liveChatId: string | null = null;

    private readonly messageCache = new Map<string, number>();

    private grpcClient: grpc.Client | null = null;

    async initialize() {
        if (this.running) {
            return;
        }

        this.running = true;

        this.accessToken = StreamElementsService.getWidgetModerationAccessToken(Platform.YouTube);

        this.expiresAt = StreamElementsService.getWidgetModerationExpiresAt(Platform.YouTube);

        console.log("[YouTubeChatDeletion] Servicio inicializado. Esperando mensajes de chat.");
    }

    async shutdown() {
        this.running = false;

        this.disconnectCurrentChat();

        this.accessToken = null;
        this.expiresAt = null;
        this.liveChatId = null;

        this.messageCache.clear();
    }

    async deleteMessage(messageId: string) {
        const normalizedId = messageId.trim();

        if (!normalizedId) {
            throw new Error("El identificador del mensaje de YouTube es obligatorio.");
        }

        await this.ensureAccessToken();

        if (!this.accessToken) {
            throw new Error("Conecta YouTube desde el widget de moderación antes de borrar mensajes.");
        }

        const response = await fetch(
            `https://www.googleapis.com/youtube/v3/liveChat/messages?id=${encodeURIComponent(normalizedId)}`,
            {
                method: "DELETE",
                headers: {
                    Authorization: `Bearer ${this.accessToken}`
                }
            }
        );

        if (response.ok) {
            return;
        }

        const payload = (await response.json().catch(() => null)) as {
            error?: { message?: string; errors?: Array<{ reason?: string }> };
        } | null;
        const reason = payload?.error?.errors?.[0]?.reason;

        if (response.status === 403 && (reason === "insufficientPermissions" || reason === "forbidden")) {
            throw new Error(
                "YouTube rechazó el borrado. La cuenta conectada debe ser propietaria o moderadora del canal y autorizar el permiso de moderación."
            );
        }

        throw new Error(payload?.error?.message ?? `YouTube no pudo borrar el mensaje (HTTP ${response.status}).`);
    }

    /**
     * Envía un mensaje al chat en directo. La API de YouTube no tiene respuestas:
     * para responder, el mensaje empieza mencionando al autor (@nombre).
     * El chat (`liveChatId`) viene en los mensajes de YouTube que se reciben.
     */
    async sendMessage(text: string, liveChatId = this.liveChatId) {
        const messageText = text.trim();

        if (!messageText) {
            throw new Error("El mensaje no puede estar vacío.");
        }

        if (messageText.length > 200) {
            throw new Error("YouTube no permite mensajes de más de 200 caracteres.");
        }

        if (!liveChatId) {
            throw new Error("No se conoce el chat en directo de YouTube de este mensaje.");
        }

        await this.ensureAccessToken();

        if (!this.accessToken) {
            throw new Error("Conecta YouTube desde el widget de moderación antes de enviar mensajes.");
        }

        const response = await fetch("https://www.googleapis.com/youtube/v3/liveChat/messages?part=snippet", {
            method: "POST",
            headers: {
                Authorization: `Bearer ${this.accessToken}`,
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                snippet: {
                    liveChatId,
                    type: "textMessageEvent",
                    textMessageDetails: { messageText }
                }
            })
        });

        if (response.ok) {
            return;
        }

        const payload = (await response.json().catch(() => null)) as { error?: { message?: string } } | null;

        throw new Error(payload?.error?.message ?? `YouTube no pudo enviar el mensaje (HTTP ${response.status}).`);
    }

    /**
     * Se llama cuando StreamElements recibe un mensaje de chat de YouTube.
     *
     * Si ya estamos conectados al mismo chat:
     *   - No hacemos nada.
     *
     * Si llega un chatId diferente:
     *   - Desconectamos el stream actual.
     *   - Conectamos al nuevo chat.
     */
    connectFromChat(chatId: string) {
        if (!this.running) {
            return;
        }

        if (!chatId) {
            return;
        }

        if (this.liveChatId === chatId && this.abortController) {
            return;
        }

        console.log(`[YouTubeChatDeletion] Nuevo chatId recibido: ${chatId}`);

        if (this.liveChatId && this.liveChatId !== chatId) {
            console.log(`[YouTubeChatDeletion] Cambiando de chat: ${this.liveChatId} -> ${chatId}`);

            this.disconnectCurrentChat();
        }

        this.liveChatId = chatId;

        void this.connect(chatId);
    }

    /**
     * Desconecta el stream actual sin detener el servicio.
     *
     * El servicio queda esperando a que llegue otro mensaje de chat
     * para volver a conectarse.
     */
    private disconnectCurrentChat() {
        this.abortController?.abort();
        this.abortController = null;

        this.grpcClient?.close();
        this.grpcClient = null;

        this.liveChatId = null;
    }

    /**
     * Conecta streamList directamente al liveChatId recibido
     * desde el evento de chat de StreamElements.
     *
     * No realiza ninguna petición para buscar el directo.
     */
    private async connect(chatId: string) {
        if (!this.running) {
            return;
        }

        try {
            await this.ensureAccessToken();

            if (!this.accessToken) {
                console.warn("[YouTubeChatDeletion] No hay access token disponible para conectar al chat.");

                if (this.liveChatId === chatId) {
                    this.liveChatId = null;
                }

                return;
            }

            console.log(`[YouTubeChatDeletion] Conectando mediante streamList: ${chatId}`);

            await this.listen(chatId);
        } catch (error) {
            if (!this.running) {
                return;
            }

            if ((error as Error)?.name === "AbortError") {
                return;
            }

            console.error("[YouTubeChatDeletion] streamList error:", {
                name: error instanceof Error ? error.name : typeof error,
                message: error instanceof Error ? error.message : String(error),
                code: (error as { code?: unknown })?.code,
                details: (error as { details?: unknown })?.details,
                metadata: (error as { metadata?: unknown })?.metadata
            });

            if (this.isStreamListRateLimit(error)) {
                console.warn("[YouTubeChatDeletion] streamList limitado por YouTube.");
            }

            /*
             * Solo limpiamos el chat si seguimos conectados
             * al mismo chat que produjo este connect().
             *
             * Esto evita que un stream antiguo que termine después
             * pueda borrar un chatId nuevo.
             */
            if (this.liveChatId === chatId) {
                this.liveChatId = null;
            }
        }
    }

    private async ensureAccessToken() {
        if (!this.accessToken) {
            this.accessToken = StreamElementsService.getWidgetModerationAccessToken(Platform.YouTube);
        }

        if (!this.expiresAt) {
            this.expiresAt = StreamElementsService.getWidgetModerationExpiresAt(Platform.YouTube);
        }

        const refreshBefore = 60_000;

        if (this.accessToken && this.expiresAt && this.expiresAt > Date.now() + refreshBefore) {
            return;
        }

        const refreshToken = StreamElementsService.getWidgetModerationRefreshToken(Platform.YouTube);

        if (!refreshToken) {
            this.accessToken = null;
            return;
        }

        const response = await fetch("https://bcknd.xtomanuel.dev/youtube-oauth/refresh", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                refreshToken
            })
        });

        if (!response.ok) {
            throw new Error(`YouTube OAuth refresh failed: ${response.status} ${response.statusText}`);
        }

        const data = (await response.json()) as {
            accessToken?: string;
            expiresAt?: number;
        };

        if (!data.accessToken || !data.expiresAt) {
            throw new Error("YouTube OAuth refresh returned incomplete tokens");
        }

        this.accessToken = data.accessToken;
        this.expiresAt = data.expiresAt;

        StreamElementsService.setWidgetModerationAccessToken(Platform.YouTube, data.accessToken);

        StreamElementsService.setWidgetModerationExpiresAt(Platform.YouTube, data.expiresAt);
    }

    private async listen(chatId: string) {
        this.abortController?.abort();

        const controller = new AbortController();

        this.abortController = controller;

        this.messageCache.clear();

        await this.ensureAccessToken();

        if (!this.accessToken) {
            throw new Error("YouTube access token unavailable");
        }

        await this.consumeStream(chatId, undefined, controller.signal);
    }

    private async consumeStream(chatId: string, pageToken: string | undefined, signal: AbortSignal): Promise<string | undefined> {
        if (!this.accessToken) {
            throw new Error("YouTube access token unavailable");
        }

        const protoPath = path.join(process.cwd(), "server", "modules", "youtube", "proto", "stream_list.proto");

        const root = await protobuf.load(protoPath);

        const RequestType = root.lookupType("youtube.api.v3.LiveChatMessageListRequest");

        const ResponseType = root.lookupType("youtube.api.v3.LiveChatMessageListResponse");

        const clientConstructor = grpc.makeGenericClientConstructor(
            {
                StreamList: {
                    path: "/youtube.api.v3.V3DataLiveChatMessageService/StreamList",
                    requestStream: false,
                    responseStream: true,

                    requestSerialize: (value: unknown) =>
                        Buffer.from(RequestType.encode(RequestType.fromObject(value as Record<string, unknown>)).finish()),

                    requestDeserialize: (value: Buffer) =>
                        RequestType.toObject(RequestType.decode(value), {
                            longs: String,
                            enums: Number,
                            defaults: false
                        }),

                    responseSerialize: (value: unknown) =>
                        Buffer.from(ResponseType.encode(ResponseType.fromObject(value as Record<string, unknown>)).finish()),

                    responseDeserialize: (value: Buffer) =>
                        ResponseType.toObject(ResponseType.decode(value), {
                            longs: String,
                            enums: Number,
                            defaults: false
                        })
                }
            },
            "V3DataLiveChatMessageService"
        );

        const client = new clientConstructor("youtube.googleapis.com:443", grpc.credentials.createSsl());

        this.grpcClient = client;

        const metadata = new grpc.Metadata();

        metadata.set("authorization", `Bearer ${this.accessToken}`);

        const request: StreamListRequest = {
            live_chat_id: chatId,
            part: ["id", "snippet"]
        };

        if (pageToken) {
            request.page_token = pageToken;
        }

        console.log(`[YouTubeChatDeletion] streamList conectado${pageToken ? " desde nextPageToken" : ""}`);

        return await new Promise<string | undefined>((resolve, reject) => {
            let lastPageToken: string | undefined = pageToken;

            let settled = false;

            const stream = client.StreamList(request, metadata) as grpc.ClientReadableStream<StreamListResponse>;

            const finish = (error?: Error, token?: string) => {
                if (settled) {
                    return;
                }

                settled = true;

                stream.removeAllListeners();

                client.close();

                if (this.grpcClient === client) {
                    this.grpcClient = null;
                }

                if (error) {
                    reject(error);
                    return;
                }

                resolve(token);
            };

            stream.on("data", (response: StreamListResponse) => {
                if (response.next_page_token) {
                    lastPageToken = response.next_page_token;
                }

                for (const item of response.items ?? []) {
                    this.handleStreamMessage(item);
                }
            });

            stream.on("error", (error: Error) => {
                if (signal.aborted) {
                    finish(new DOMException("Aborted", "AbortError"));

                    return;
                }

                finish(error);
            });

            stream.on("end", () => {
                finish(undefined, lastPageToken);
            });

            stream.on("close", () => {
                if (signal.aborted) {
                    finish(new DOMException("Aborted", "AbortError"));
                }
            });

            signal.addEventListener(
                "abort",
                () => {
                    stream.cancel();

                    finish(new DOMException("Aborted", "AbortError"));
                },
                { once: true }
            );
        });
    }

    private handleStreamMessage(message: StreamListMessage) {
        if (!message.id) {
            return;
        }

        const type = message.snippet?.type;

        if (type === 2) {
            console.log(`[YouTubeChatDeletion] 🪦 TOMBSTONE recibido: ${message.id}`);

            this.publishDeletedMessage(message.id);

            return;
        }

        this.cacheMessage(message.id);
    }

    private cacheMessage(messageId: string) {
        if (this.messageCache.has(messageId)) {
            return;
        }

        this.messageCache.set(messageId, Date.now());

        while (this.messageCache.size > YouTubeChatDeletionService.MAX_CACHED_MESSAGES) {
            const oldestMessageId = this.messageCache.keys().next().value;

            if (!oldestMessageId) {
                break;
            }

            this.messageCache.delete(oldestMessageId);
        }
    }

    private publishDeletedMessage(messageId: string) {
        const broadcast = StreamElementsService.getChannel(Platform.YouTube);

        if (!broadcast) {
            console.log(
                `[YouTubeChatDeletion] No se puede publicar el borrado: canal de YouTube no configurado | mensaje: ${messageId}`
            );

            return;
        }

        console.log(`[YouTubeChatDeletion] 🗑️ Publicando borrado: ${messageId} | canal: ${broadcast}`);

        const data: YouTubeModerationDeleteMessage = {
            type: "delete-message",
            messageId,
            broadcast,
            platform: Platform.YouTube
        };

        EventBus.publish({
            type: MessageType.StreamElementsModeration,
            data
        });
    }

    private isStreamListRateLimit(error: unknown): boolean {
        if (!(error instanceof Error)) {
            return false;
        }

        const grpcError = error as Error & {
            code?: number;
            details?: string;
        };

        return (
            grpcError.code === 8 ||
            grpcError.message.includes("RESOURCE_EXHAUSTED") ||
            grpcError.message.includes("rateLimitExceeded") ||
            grpcError.details?.includes("Resource has been exhausted") === true
        );
    }
}

export default new YouTubeChatDeletionService();
