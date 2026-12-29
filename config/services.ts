// config/services.ts

import CoreServicesConfig from "@wavyn/core/config/services";

/**
 * Servicios externos que no son plataformas de streaming: los del core (emojis y 7TV) y los de la app.
 */
const ServicesConfig = {
    ...CoreServicesConfig,

    /** Síntesis de voz (voces de TikTok). */
    tts: "https://tiktok-tts.weilnet.workers.dev/api/generation",

    fontsource: {
        /** Catálogo de tipografías. */
        api: "https://api.fontsource.org/v1/fonts",

        /** Archivos de las tipografías. */
        cdn: "https://cdn.jsdelivr.net/fontsource/fonts"
    }
};

export default ServicesConfig;
