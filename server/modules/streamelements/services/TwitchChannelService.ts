// server/modules/streamelements/services/TwitchChannelService.ts

import TwitchConfig from "@/config/twitch";
import AsyncCache from "@/server/core/AsyncCache";

/**
 * Foto de perfil de los canales de Twitch (API pública de ivr.fi, sin token).
 * Se usa para mostrar el canal de origen de los mensajes en un chat compartido.
 */
async function loadProfileImage(id: string): Promise<string | null> {
    try {
        const response = await fetch(`${TwitchConfig.usersApi}?id=${encodeURIComponent(id)}`);

        if (!response.ok) {
            throw new Error(`HTTP ${response.status}`);
        }

        const data = (await response.json()) as Array<{ logo?: string }>;

        return data[0]?.logo || null;
    } catch (error) {
        console.error(`[TwitchChannelService] No se pudo obtener la foto del canal ${id}:`, error);

        return null;
    }
}

class TwitchChannelService {
    // Los fallos no se guardan: se vuelve a intentar con el siguiente mensaje.
    private readonly profileImages = new AsyncCache<string | null>(loadProfileImage, image => image !== null);

    getProfileImage(id: string): Promise<string | null> {
        return this.profileImages.get(id);
    }
}

export default new TwitchChannelService();
