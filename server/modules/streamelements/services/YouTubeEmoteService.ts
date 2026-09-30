// server/modules/streamelements/services/YouTubeEmoteService.ts

interface YouTubeEmote {
    id: string;
    name: string;
    imageUrl: string;
}

interface YouTubeEmoteCache {
    emotes: Map<string, YouTubeEmote>;
    expiresAt: number;
}

const CACHE_TTL = 30 * 60 * 1000;

class YouTubeEmoteService {
    private cache: YouTubeEmoteCache | null = null;

    async initialize(): Promise<void> {
        if (this.cache && this.cache.expiresAt > Date.now()) {
            return;
        }

        try {
            const response = await fetch(
                "https://gist.githubusercontent.com/ZonianMidian/fc833761e7d31a3e64cd0ff288d61067/raw/youtube_emojis.json"
            );

            if (!response.ok) {
                throw new Error(`YouTube emotes API: ${response.status} ${response.statusText}`);
            }

            const data = (await response.json()) as {
                id?: string;
                name?: string;
                image?: string;
            }[];

            const emotes = new Map<string, YouTubeEmote>();

            for (const item of data) {
                if (!item.id || !item.name || !item.image) {
                    continue;
                }

                const name = item.name.replace(/^:|:$/g, "");

                emotes.set(name.toLowerCase(), {
                    id: item.id,
                    name,
                    imageUrl: item.image
                });
            }

            this.cache = {
                emotes,
                expiresAt: Date.now() + CACHE_TTL
            };
        } catch (error) {
            console.error("[YouTubeEmoteService] Error cargando emotes:", error);
        }
    }

    async resolve(name: string): Promise<YouTubeEmote | null> {
        await this.initialize();

        return this.cache?.emotes.get(name.toLowerCase()) ?? null;
    }

    async resolveAll(): Promise<Map<string, YouTubeEmote>> {
        await this.initialize();

        return this.cache?.emotes ?? new Map();
    }

    clear(): void {
        this.cache = null;
    }
}

export default new YouTubeEmoteService();
