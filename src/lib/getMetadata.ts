// src/lib/getMetadata.ts

interface AppMetadata {
    title: string;
    description: string;
}

const DEFAULT_METADATA: AppMetadata = {
    title: "OBS - Streaming",
    description: "Centro de control de la aplicación."
};

const getMetadata = (path: string): AppMetadata => {
    switch (path) {
        case "/dashboard":
            return {
                title: "Dashboard | OBS - Streaming",
                description: "Configura, prueba y supervisa tus alertas."
            };

        case "/settings":
            return {
                title: "Configuración | OBS - Streaming",
                description: "Configura el comportamiento de la aplicación."
            };

        case "/alerts":
            return {
                title: "Alertas | OBS - Streaming",
                description: "Sistema de alertas del stream."
            };

        case "/chat":
            return {
                title: "Chat | OBS - Streaming",
                description: "Chat principal del stream."
            };

        case "/wa-chat":
            return {
                title: "WA - Chat | OBS - Streaming",
                description: "Chat con formato de WhatsApp para el stream."
            };

        case "/lineal-chat":
            return {
                title: "Lineal Chat | OBS - Streaming",
                description: "Chat en horizontal para el stream."
            };

        case "/event":
            return {
                title: "Eventos | OBS - Streaming",
                description: "Eventos para mostrar en el stream."
            };

        case "/starting-soon":
            return {
                title: "Starting Soon | OBS - Streaming",
                description: "Overlay de 'Starting Soon' para el stream."
            };

        case "/be-right-back":
            return {
                title: "Be Right Back | OBS - Streaming",
                description: "Overlay de 'Be Right Back' para el stream."
            };

        case "/ending":
            return {
                title: "Ending | OBS - Streaming",
                description: "Overlay de 'Ending' para el stream."
            };

        case "/panel/alerts":
            return {
                title: "Panel de Alertas | OBS - Streaming",
                description: ""
            };

        case "/panel/multi-chat":
            return {
                title: "Panel de Multi Chat | OBS - Streaming",
                description: ""
            };

        case "/panel/chat":
            return {
                title: "Panel de Chat | OBS - Streaming",
                description: ""
            };

        case "/panel/wa-chat":
            return {
                title: "Panel de WA - Chat | OBS - Streaming",
                description: ""
            };

        case "/panel/lineal-chat":
            return {
                title: "Panel de Lineal Chat | OBS - Streaming",
                description: ""
            };

        case "/panel/event":
            return {
                title: "Panel de Eventos | OBS - Streaming",
                description: ""
            };

        case "/panel/starting-soon":
            return {
                title: "Panel de Starting Soon | OBS - Streaming",
                description: ""
            };

        case "/panel/be-right-back":
            return {
                title: "Panel de Be Right Back | OBS - Streaming",
                description: ""
            };

        case "/panel/ending":
            return {
                title: "Panel de Ending | OBS - Streaming",
                description: ""
            };

        default:
            return DEFAULT_METADATA;
    }
};

export default getMetadata;
