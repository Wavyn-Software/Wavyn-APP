// server/modules/youtube/services/YouTubeChatDeletionService.ts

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

interface YouTubeLiveBroadcast {
    id?: string;
    snippet?: {
        liveChatId?: string;
    };
    status?: {
        lifeCycleStatus?: string;
    };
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

    private reconnectTimer: ReturnType<typeof setTimeout> | null = null;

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

        if (!this.accessToken) {
            this.running = false;
            return;
        }

        await this.connect();
    }

    async shutdown() {
        this.running = false;

        if (this.reconnectTimer) {
            clearTimeout(this.reconnectTimer);
            this.reconnectTimer = null;
        }

        this.abortController?.abort();
        this.abortController = null;

        this.grpcClient?.close();
        this.grpcClient = null;

        this.liveChatId = null;

        this.messageCache.clear();
    }

    private async connect() {
        if (!this.running) {
            return;
        }

        try {
            await this.ensureAccessToken();

            if (!this.accessToken) {
                this.scheduleReconnect();
                return;
            }

            if (!this.liveChatId) {
                this.liveChatId = await this.getActiveLiveChatId();

                if (!this.liveChatId) {
                    this.scheduleReconnect();
                    return;
                }
            } else {
                console.log(`[YouTubeChatDeletion] Reutilizando liveChatId: ${this.liveChatId}`);
            }

            await this.listen(this.liveChatId);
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
                console.warn("[YouTubeChatDeletion] streamList limitado por YouTube. Reintentando en 60 segundos.");

                this.scheduleReconnect(60_000);
                return;
            }

            console.error("[YouTubeChatDeletion] Error:", error);

            this.scheduleReconnect();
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

    private async getActiveLiveChatId(): Promise<string | null> {
        if (!this.accessToken) {
            return null;
        }

        const url = new URL("https://www.googleapis.com/youtube/v3/liveBroadcasts");

        url.searchParams.set("part", "id,snippet,status");
        url.searchParams.set("mine", "true");

        const response = await fetch(url, {
            headers: {
                Authorization: `Bearer ${this.accessToken}`,
                Accept: "application/json"
            }
        });

        if (!response.ok) {
            const body = await response.text();

            throw new Error(`YouTube liveBroadcasts failed: ${response.status} ${response.statusText} - ${body}`);
        }

        const data = (await response.json()) as {
            items?: YouTubeLiveBroadcast[];
        };

        const liveBroadcast = data.items?.find(
            broadcast => broadcast.snippet?.liveChatId && broadcast.status?.lifeCycleStatus === "live"
        );

        if (!liveBroadcast?.snippet?.liveChatId) {
            console.log("[YouTubeChatDeletion] No hay ningún directo activo.");

            return null;
        }

        console.log(
            `[YouTubeChatDeletion] Directo activo encontrado: ${
                liveBroadcast.id ?? "unknown"
            } | liveChatId: ${liveBroadcast.snippet.liveChatId}`
        );

        return liveBroadcast.snippet.liveChatId;
    }

    private async listen(liveChatId: string) {
        this.abortController?.abort();

        const controller = new AbortController();

        this.abortController = controller;

        this.messageCache.clear();

        console.log(`[YouTubeChatDeletion] Conectando mediante streamList: ${liveChatId}`);

        await this.ensureAccessToken();

        if (!this.accessToken) {
            throw new Error("YouTube access token unavailable");
        }

        await this.consumeStream(liveChatId, undefined, controller.signal);
    }

    private async consumeStream(
        liveChatId: string,
        pageToken: string | undefined,
        signal: AbortSignal
    ): Promise<string | undefined> {
        if (!this.accessToken) {
            throw new Error("YouTube access token unavailable");
        }

        const root = await protobuf.load(require.resolve("@/server/modules/youtube/proto/stream_list.proto"));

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
            live_chat_id: liveChatId,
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

    private scheduleReconnect(delay = 5000) {
        if (!this.running || this.reconnectTimer) {
            return;
        }

        this.reconnectTimer = setTimeout(() => {
            this.reconnectTimer = null;

            void this.connect();
        }, delay);
    }
}

export default new YouTubeChatDeletionService();
