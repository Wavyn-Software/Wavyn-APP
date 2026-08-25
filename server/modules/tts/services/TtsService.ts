// server/modules/tts/services/TtsService.ts

import { TtsSession, voices } from "@mintplex-labs/piper-tts-web";

import type { VoiceId } from "@mintplex-labs/piper-tts-web";

class TtsService {
    private sessions = new Map<string, Promise<TtsSession>>();

    async getVoices() {
        const availableVoices = await voices();

        return availableVoices.map(voice => ({
            id: voice.key,
            name: voice.name,
            language: voice.language.name_native,
            quality: voice.quality
        }));
    }

    async synthesize(text: string, voice: string): Promise<ArrayBuffer> {
        console.log("[TTS] Generando audio");
        console.log("[TTS] Voz:", voice);
        console.log("[TTS] Texto:", text);

        const session = await this.getSession(voice as VoiceId);

        console.log("[TTS] Sesión lista");

        const audio = await session.predict(text);

        console.log("[TTS] Audio generado:", audio.size, "bytes");

        return await audio.arrayBuffer();
    }

    private getSession(voiceId: VoiceId): Promise<TtsSession> {
        const existing = this.sessions.get(voiceId);

        if (existing) {
            console.log("[TTS] Reutilizando sesión:", voiceId);

            return existing;
        }

        console.log("[TTS] Creando sesión:", voiceId);

        const session = TtsSession.create({
            voiceId,

            logger: message => {
                console.log("[Piper]", message);
            }
        }).catch(error => {
            this.sessions.delete(voiceId);

            throw error;
        });

        this.sessions.set(voiceId, session);

        return session;
    }
}

export default new TtsService();
