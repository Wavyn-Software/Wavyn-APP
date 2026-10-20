import StreamElementsService from "@/server/modules/streamelements/services/StreamElementsService";
import { Platform } from "@/shared/platform/Platform";

const API = "https://api.kick.com/public/v1";
type KickUser = { user_id: number; name: string; channel_id?: number };

class KickModerationService {
    private user: KickUser | null = null;
    private async request<T>(path: string, init: RequestInit = {}): Promise<T> {
        const token = StreamElementsService.getWidgetModerationAccessToken(Platform.Kick);
        const clientId = StreamElementsService.getWidgetModerationClientId(Platform.Kick);
        if (!token || !clientId) throw new Error("Kick no está conectado. Inicia sesión con Kick desde Wavyn.");
        const response = await fetch(`${API}${path}`, { ...init, headers: { Authorization: `Bearer ${token}`, "Client-Id": clientId, ...(init.body ? { "Content-Type": "application/json" } : {}), ...init.headers } });
        if (!response.ok) throw new Error(`Error de Kick (${response.status}): ${await response.text()}`);
        if (response.status === 204) return undefined as T;
        return await response.json() as T;
    }
    private async getUser() {
        if (this.user) return this.user;
        const result = await this.request<{ data: KickUser[] }>("/users");
        if (!result.data[0]) throw new Error("No se pudo obtener la cuenta conectada de Kick.");
        return this.user = result.data[0];
    }
    async deleteMessage(id: string) {
        await this.request(`/chat/${encodeURIComponent(id)}`, { method: "DELETE" });
    }
    async suspendUser(userId: string, duration?: number, reason?: string) {
        const moderator = await this.getUser();
        await this.request("/moderation/bans", { method: "POST", body: JSON.stringify({ broadcaster_user_id: moderator.user_id, user_id: Number(userId), ...(duration ? { duration } : {}), ...(reason?.trim() ? { reason: reason.trim() } : {}) }) });
    }
    invalidateUser() { this.user = null; }
}
export default new KickModerationService();
