// config/backend.ts

const BACKEND_URL = "https://bcknd.xtomanuel.dev";

/**
 * Backend de Wavyn: actualizaciones, changelog y OAuth de las plataformas.
 */
const BackendConfig = {
    url: BACKEND_URL,

    version: `${BACKEND_URL}/wavyn-app/version`,

    changelog: `${BACKEND_URL}/wavyn-app/changelog`,

    download: `${BACKEND_URL}/wavyn-app/download`,

    /** Inicio de sesión OAuth de una plataforma (`twitch`, `kick`, `youtube`). */
    oauthAuthorize: (platform: string) => `${BACKEND_URL}/${platform}-oauth/authorize?origin=wavyn-app`,

    /** Renovación del token OAuth de una plataforma. */
    oauthRefresh: (platform: string) => `${BACKEND_URL}/${platform}-oauth/refresh`
};

export default BackendConfig;
