// config/services.ts

/**
 * Servicios externos que no son plataformas de streaming.
 */
const ServicesConfig = {
    /** Síntesis de voz (voces de TikTok). */
    tts: "https://tiktok-tts.weilnet.workers.dev/api/generation",

    fontsource: {
        /** Catálogo de tipografías. */
        api: "https://api.fontsource.org/v1/fonts",

        /** Archivos de las tipografías. */
        cdn: "https://cdn.jsdelivr.net/fontsource/fonts"
    },

    /** Imágenes de los emojis: `${twemoji}/${codePoints}.png`. */
    twemoji: "https://cdn.jsdelivr.net/gh/jdecked/twemoji@latest/assets/72x72",

    /** API de 7TV (emotes). */
    sevenTV: "https://7tv.io/v3"
};

export default ServicesConfig;
