// src/lib/getMetadata.ts

interface AppMetadata {
    title: string;
    description: string;
}

const APP_NAME = "Wavyn - APP";

const DEFAULT_METADATA: AppMetadata = {
    title: APP_NAME,
    description: "Centro de control de la aplicación."
};

const NOT_FOUND: [title: string, description: string] = ["Página no encontrada", ""];

/**
 * Nombre de cada sección configurable: se usa en sus rutas /panel y /config.
 */
const SECTION_NAMES: Record<string, string> = {
    alerts: "Alertas",
    "activity-feed": "Feed de actividad",
    "multi-chat": "Multi Chat",
    moderation: "Moderación",
    chat: "Chat",
    "wa-chat": "WA - Chat",
    "lineal-chat": "Lineal Chat",
    "vertical-chat": "Vertical Chat",
    "social-media": "Redes Sociales",
    polls: "Encuestas",
    predictions: "Predicciones",
    event: "Eventos",
    "starting-soon": "Starting Soon",
    "be-right-back": "Be Right Back",
    ending: "Ending"
};

/**
 * Título (sin el nombre de la aplicación) y descripción de cada ruta.
 */
const PAGES: Record<string, [title: string, description: string]> = {
    "/dashboard": ["Dashboard", "Configura, prueba y supervisa tus alertas."],
    "/settings": ["Configuración", "Configura el comportamiento de la aplicación."],
    "/update": ["Actualización", "Actualiza la aplicación a la última versión."],
    "/changelog": ["Changelog", "Historial de cambios de la aplicación."],

    // Overlays
    "/alerts": ["Alertas", "Sistema de alertas del stream."],
    "/chat": ["Chat", "Chat principal del stream."],
    "/wa-chat": ["WA - Chat", "Chat con formato de WhatsApp para el stream."],
    "/lineal-chat": ["Lineal Chat", "Chat en horizontal para el stream."],
    "/vertical-chat": ["Vertical Chat", "Chat vertical unificado para el stream."],
    "/social-media": ["Redes Sociales", "Overlay de redes sociales para el stream."],
    "/polls": ["Encuestas", "La encuesta de Twitch en curso."],
    "/predictions": ["Predicciones", "La predicción de Twitch en curso."],
    "/event": ["Eventos", "Eventos para mostrar en el stream."],
    "/starting-soon": ["Starting Soon", "Overlay de 'Starting Soon' para el stream."],
    "/be-right-back": ["Be Right Back", "Overlay de 'Be Right Back' para el stream."],
    "/ending": ["Ending", "Overlay de 'Ending' para el stream."],

    // Código personalizado
    "/custom/alerts": ["Código personalizado de alertas", "Editor de código personalizado para las alertas."],
    "/custom/social-media": [
        "Código personalizado de redes sociales",
        "Editor de código personalizado para el overlay de redes sociales."
    ],
    "/custom/event": ["Código personalizado de evento", "Editor de código personalizado para el overlay de evento."],
    "/custom/polls": ["Código personalizado de encuestas", "Editor de código personalizado para el overlay de encuestas."],
    "/custom/predictions": [
        "Código personalizado de predicciones",
        "Editor de código personalizado para el overlay de predicciones."
    ],
    "/custom/chat": ["Código personalizado de chat", "Editor de código personalizado para el overlay de chat."],
    "/custom/wa-chat": ["Código personalizado de WA Chat", "Editor de código personalizado para el overlay de WA Chat."],
    "/custom/lineal-chat": [
        "Código personalizado de Lineal Chat",
        "Editor de código personalizado para el overlay de Lineal Chat."
    ],
    "/custom/vertical-chat": [
        "Código personalizado de chat vertical",
        "Editor de código personalizado para el overlay de chat vertical."
    ],

    // Paneles (docks) y páginas de configuración de cada sección
    ...Object.fromEntries(
        Object.entries(SECTION_NAMES).flatMap(([path, name]) => [
            [`/panel/${path}`, [`Panel de ${name}`, ""]],
            [`/config/${path}`, [`Configuración de ${name}`, ""]]
        ])
    )
};

const getMetadata = (path: string): AppMetadata => {
    // "/settings/" es la misma página que "/settings".
    const route = path.replace(/\/+$/, "");

    if (!route) {
        return DEFAULT_METADATA;
    }

    const [title, description] = PAGES[route] ?? NOT_FOUND;

    return { title: `${title} | ${APP_NAME}`, description };
};

export default getMetadata;
