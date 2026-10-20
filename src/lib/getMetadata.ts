// src/lib/getMetadata.ts

interface AppMetadata {
    title: string;
    description: string;
}

const DEFAULT_METADATA: AppMetadata = {
    title: "Wavyn - APP",
    description: "Centro de control de la aplicación."
};

const getMetadata = (path: string): AppMetadata => {
    switch (path) {
        case "/dashboard":
            return {
                title: "Dashboard | Wavyn - APP",
                description: "Configura, prueba y supervisa tus alertas."
            };

        case "/settings":
            return {
                title: "Configuración | Wavyn - APP",
                description: "Configura el comportamiento de la aplicación."
            };

        case "/update":
            return {
                title: "Actualización | Wavyn - APP",
                description: "Actualiza la aplicación a la última versión."
            };

        case "/changelog":
            return {
                title: "Changelog | Wavyn - APP",
                description: "Historial de cambios de la aplicación."
            };

        case "/alerts":
            return {
                title: "Alertas | Wavyn - APP",
                description: "Sistema de alertas del stream."
            };

        case "/chat":
            return {
                title: "Chat | Wavyn - APP",
                description: "Chat principal del stream."
            };

        case "/wa-chat":
            return {
                title: "WA - Chat | Wavyn - APP",
                description: "Chat con formato de WhatsApp para el stream."
            };

        case "/lineal-chat":
            return {
                title: "Lineal Chat | Wavyn - APP",
                description: "Chat en horizontal para el stream."
            };

        case "/vertical-chat":
            return {
                title: "Vertical Chat | Wavyn - APP",
                description: "Chat vertical unificado para el stream."
            };

        case "/social-media":
            return {
                title: "Redes Sociales | Wavyn - APP",
                description: "Overlay de redes sociales para el stream."
            };

        case "/custom/alerts":
            return {
                title: "Código personalizado de alertas | Wavyn - APP",
                description: "Editor de código personalizado para las alertas."
            };

        case "/custom/social-media":
            return {
                title: "Código personalizado de redes sociales | Wavyn - APP",
                description: "Editor de código personalizado para el overlay de redes sociales."
            };

        case "/event":
            return {
                title: "Eventos | Wavyn - APP",
                description: "Eventos para mostrar en el stream."
            };

        case "/starting-soon":
            return {
                title: "Starting Soon | Wavyn - APP",
                description: "Overlay de 'Starting Soon' para el stream."
            };

        case "/be-right-back":
            return {
                title: "Be Right Back | Wavyn - APP",
                description: "Overlay de 'Be Right Back' para el stream."
            };

        case "/ending":
            return {
                title: "Ending | Wavyn - APP",
                description: "Overlay de 'Ending' para el stream."
            };

        case "/panel/alerts":
            return {
                title: "Panel de Alertas | Wavyn - APP",
                description: ""
            };

        case "/panel/multi-chat":
            return {
                title: "Panel de Multi Chat | Wavyn - APP",
                description: ""
            };

        case "/panel/chat":
            return {
                title: "Panel de Chat | Wavyn - APP",
                description: ""
            };

        case "/panel/wa-chat":
            return {
                title: "Panel de WA - Chat | Wavyn - APP",
                description: ""
            };

        case "/panel/lineal-chat":
            return {
                title: "Panel de Lineal Chat | Wavyn - APP",
                description: ""
            };

        case "/panel/vertical-chat":
            return {
                title: "Panel de Vertical Chat | Wavyn - APP",
                description: ""
            };

        case "/panel/social-media":
            return {
                title: "Panel de Redes Sociales | Wavyn - APP",
                description: ""
            };

        case "/panel/event":
            return {
                title: "Panel de Eventos | Wavyn - APP",
                description: ""
            };

        case "/panel/starting-soon":
            return {
                title: "Panel de Starting Soon | Wavyn - APP",
                description: ""
            };

        case "/panel/be-right-back":
            return {
                title: "Panel de Be Right Back | Wavyn - APP",
                description: ""
            };

        case "/panel/ending":
            return {
                title: "Panel de Ending | Wavyn - APP",
                description: ""
            };

        default:
            return DEFAULT_METADATA;
    }
};

export default getMetadata;
