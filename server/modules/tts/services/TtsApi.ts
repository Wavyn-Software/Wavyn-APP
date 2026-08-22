// server/modules/tts/services/TtsApi.ts

export interface TtsVoice {
    id: string;

    name: string;

    language: string;
}

class TtsApi {
    private readonly baseUrl = "http://localhost:5000";

    async getVoices(): Promise<TtsVoice[]> {
        const response = await fetch(`${this.baseUrl}/voices`);

        if (!response.ok) {
            throw new Error(`Error obteniendo voces TTS: ${await response.text()}`);
        }

        return response.json() as Promise<TtsVoice[]>;
    }

    async generate(text: string, voice: string): Promise<ArrayBuffer> {
        const response = await fetch(`${this.baseUrl}/tts`, {
            method: "POST",

            headers: {
                "Content-Type": "application/json"
            },

            body: JSON.stringify({
                text,
                voice
            })
        });

        if (!response.ok) {
            throw new Error(`Error generando TTS: ${await response.text()}`);
        }

        return response.arrayBuffer();
    }
}

export default new TtsApi();
