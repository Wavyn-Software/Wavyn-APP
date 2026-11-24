// server/modules/kick/services/KickModerationService.ts

import KickConfig from "@/config/kick";
import OAuthDisconnectService from "@/server/modules/oauth/services/OAuthDisconnectService";
import OAuthTokenService from "@/server/modules/oauth/services/OAuthTokenService";
import StreamElementsService from "@/server/modules/streamelements/services/StreamElementsService";
import { Platform } from "@/shared/platform/Platform";

interface KickUser {
    user_id: number;
    name: string;
    channel_id?: number;
}

const RECONNECT_MESSAGE = "La sesión de Kick ha caducado o no es válida. Vuelve a conectar la cuenta de Kick desde Wavyn.";

/** Introspección del token: si sigue activo y qué permisos (scopes) le ha concedido Kick. */
const INTROSPECT_URL = "https://id.kick.com/oauth/token/introspect";

/**
 * Todos los permisos que necesita Wavyn (los mismos que pide el backend): moderación, chat y eventos (canjes de puntos,
 * suscripciones, KICKs). Sin alguno la cuenta no se conecta, o se desconecta si ya lo estaba.
 */
export const KICK_REQUIRED_SCOPES = [
    "user:read",
    "channel:read",
    "moderation:ban",
    "moderation:chat_message:manage",
    "chat:write",
    "events:subscribe",
    "channel:rewards:read",
    "channel:rewards:write",
    "kicks:read"
];

/** El token es válido pero le faltan permisos: la cuenta se desconecta y hay que volver a conectarla con todos. */
export class KickPermissionError extends Error {}

/**
 * Mensaje para el usuario (toast, ventana del login, dashboard): sin detalles técnicos. Los permisos que faltan van al log
 * con `missingScopesLog`.
 */
export function missingScopesMessage(_missing: string[] = []) {
    return "No has concedido todos los permisos que necesita Wavyn. Vuelve a conectar Kick y marca todas las opciones de datos a compartir.";
}

/** Detalle técnico para el log: qué permisos (scopes) faltan. */
export function missingScopesLog(missing: string[]) {
    return `Faltan los permisos de Kick: ${missing.join(", ")}.`;
}

/** Si el token está activo y qué permisos le ha concedido Kick. */
export async function introspectKickToken(token: string): Promise<{ active: boolean; scopes: string[] }> {
    const response = await fetch(INTROSPECT_URL, { method: "POST", headers: { Authorization: `Bearer ${token}` } });
    const data = (await response.json().catch(() => null)) as { data?: { active?: boolean; scope?: string } } | null;

    return {
        active: response.ok && data?.data?.active === true,
        scopes: (data?.data?.scope ?? "").split(" ").filter(Boolean)
    };
}

/** Permisos obligatorios que le faltan a un token (vacío: los tiene todos). */
export async function getMissingKickScopes(token: string): Promise<string[]> {
    const { active, scopes } = await introspectKickToken(token);

    if (!active) {
        throw new Error("Kick no reconoce el token de la cuenta.");
    }

    return KICK_REQUIRED_SCOPES.filter(scope => !scopes.includes(scope));
}

class KickModerationService {
    private user: KickUser | null = null;
    private scopes: { token: string; active: boolean; scopes: string[] } | null = null;

    /** Si el token sigue activo y sus permisos. Se guarda por token: solo se pregunta una vez a Kick. */
    private async introspect(token: string): Promise<{ active: boolean; scopes: string[] }> {
        if (this.scopes?.token === token) {
            return this.scopes;
        }

        const result = { token, ...(await introspectKickToken(token)) };

        this.scopes = result;

        return result;
    }

    /** Permisos que Kick ha concedido al token actual. */
    async getGrantedScopes(): Promise<string[]> {
        return (await this.introspect(await this.getAccessToken())).scopes;
    }

    /** Token vigente (lo renueva `OAuthTokenRefreshModule` antes de que caduque). */
    private async getAccessToken(): Promise<string> {
        const token = await OAuthTokenService.getAccessToken(Platform.Kick).catch(() => {
            throw new Error(RECONNECT_MESSAGE);
        });

        if (!token) {
            throw new Error("Kick no está conectado. Inicia sesión con Kick desde Wavyn.");
        }

        return token;
    }

    private async refreshAccessToken(staleToken: string): Promise<string> {
        return OAuthTokenService.refresh(Platform.Kick, staleToken).catch(() => {
            throw new Error(RECONNECT_MESSAGE);
        });
    }

    /** Petición a la API pública de Kick con la cuenta conectada (también la usa KickEventsService). */
    async request<T>(path: string, init: RequestInit = {}): Promise<T> {
        const clientId = StreamElementsService.getWidgetModerationClientId(Platform.Kick);

        if (!clientId) {
            throw new Error("Kick no está conectado. Inicia sesión con Kick desde Wavyn.");
        }

        const send = (token: string) =>
            fetch(`${KickConfig.api}${path}`, {
                ...init,
                headers: {
                    Authorization: `Bearer ${token}`,
                    "Client-Id": clientId,
                    ...(init.body ? { "Content-Type": "application/json" } : {}),
                    ...init.headers
                }
            });

        const token = await this.getAccessToken();
        let response = await send(token);

        // Kick responde 401 tanto con el token caducado como cuando le falta un permiso. Con el token activo es un permiso
        // que falta (no se arregla renovándolo ni volviendo a conectar); si no, se renueva y se reintenta una vez.
        if (response.status === 401) {
            const { active, scopes } = await this.introspect(token).catch(() => ({ active: false, scopes: [] as string[] }));

            if (active) {
                const missing = KICK_REQUIRED_SCOPES.filter(scope => !scopes.includes(scope));
                const message = missingScopesMessage(missing);

                // Faltan permisos: se desconecta para que se vuelva a conectar concediéndolos todos.
                this.user = null;
                await OAuthDisconnectService.disconnect(
                    Platform.Kick,
                    missing.length ? missingScopesLog(missing) : `Kick ha denegado ${path} por falta de permisos.`,
                    message
                );

                throw new KickPermissionError(message);
            }

            response = await send(await this.refreshAccessToken(token));

            if (response.status === 401) {
                this.user = null;

                // No se va a arreglar solo: se desconecta Kick para que se vuelva a conectar.
                await OAuthDisconnectService.disconnect(Platform.Kick, RECONNECT_MESSAGE);

                throw new Error(RECONNECT_MESSAGE);
            }
        }

        if (!response.ok) {
            const details = await response.text();

            // Sin el permiso de los eventos o las recompensas. No se desconecta: depende de los permisos activados en la app
            // de Kick, no de la cuenta. Otros 403, como banear a un moderador, no son un problema de permisos.
            if (response.status === 403 && (/scope/i.test(details) || /^\/(events|channels\/rewards)/.test(path))) {
                const message = missingScopesMessage();

                this.user = null;
                await OAuthDisconnectService.disconnect(Platform.Kick, `Kick ha denegado ${path} (403): ${details}`, message);

                throw new KickPermissionError(message);
            }

            throw new Error(`Error de Kick (${response.status}): ${details}`);
        }

        // Algunas peticiones devuelven 204 sin cuerpo.
        if (response.status === 204) {
            return undefined as T;
        }

        return (await response.json()) as T;
    }

    async getUser(): Promise<KickUser> {
        if (this.user) {
            return this.user;
        }

        const result = await this.request<{ data: KickUser[] }>("/users");

        if (!result.data[0]) {
            throw new Error("No se pudo obtener la cuenta conectada de Kick.");
        }

        this.user = result.data[0];

        return this.user;
    }

    async deleteMessage(id: string) {
        await this.request(`/chat/${encodeURIComponent(id)}`, { method: "DELETE" });
    }

    /**
     * Expulsa a un usuario; con `duration`, de forma temporal.
     */
    async suspendUser(userId: string, duration?: number, reason?: string) {
        const moderator = await this.getUser();

        await this.request("/moderation/bans", {
            method: "POST",
            body: JSON.stringify({
                broadcaster_user_id: moderator.user_id,
                user_id: Number(userId),
                ...(duration ? { duration } : {}),
                ...(reason?.trim() ? { reason: reason.trim() } : {})
            })
        });
    }

    /**
     * Envía un mensaje al chat del canal; con `replyToMessageId`, como respuesta.
     * Requiere el scope chat:write.
     */
    async sendMessage(text: string, replyToMessageId?: string) {
        const content = text.trim();

        if (!content) {
            throw new Error("El mensaje no puede estar vacío.");
        }

        if (content.length > 500) {
            throw new Error("El mensaje no puede superar los 500 caracteres.");
        }

        const user = await this.getUser();

        const result = await this.request<{ data?: { is_sent?: boolean } }>("/chat", {
            method: "POST",
            body: JSON.stringify({
                content,
                type: "user",
                broadcaster_user_id: user.user_id,
                ...(replyToMessageId ? { reply_to_message_id: replyToMessageId } : {})
            })
        });

        if (result?.data?.is_sent === false) {
            throw new Error("Kick no ha enviado el mensaje.");
        }
    }

    /** Recompensas del canal para las variantes de la alerta de puntos. Requiere channel:rewards:read. */
    async listRewards(): Promise<{ id: string; title: string; cost: number }[]> {
        const result = await this.request<{ data?: { id: string; title: string; cost: number }[] }>("/channels/rewards");

        return (result?.data ?? []).map(({ id, title, cost }) => ({ id, title, cost }));
    }

    invalidateUser() {
        this.user = null;
        this.scopes = null;
    }
}

export default new KickModerationService();
