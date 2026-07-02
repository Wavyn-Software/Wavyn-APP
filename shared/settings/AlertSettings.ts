// shared/settings/AlertSettings.ts
import { SettingFieldProps } from "@/components/Settings/SettingField";

export interface AlertSetting extends Omit<SettingFieldProps, "value" | "onChange"> {
    key: string;
}

const AlertSettings: Record<string, AlertSetting[]> = {
    follow: [
        {
            key: "title",

            label: "Título",

            description: "Título que aparecerá en la alerta.",

            placeholder: "🎉 ¡Nuevo Follow!",

            type: "text"
        },
        {
            key: "message",

            label: "Mensaje",

            description: "Variables disponibles: {user}",

            placeholder: "¡{user} acaba de seguir el canal!",

            type: "textarea"
        },
        {
            key: "duration",

            label: "Duración",

            description: "Tiempo que permanecerá visible (ms).",

            placeholder: "5000",

            type: "number"
        },
        {
            key: "priority",

            label: "Prioridad",

            description: "Mayor prioridad = antes en la cola.",

            placeholder: "0",

            type: "number"
        },
        {
            key: "sound",

            label: "Sonido",

            description: "Archivo de sonido.",

            placeholder: "follow.mp3",

            type: "audio"
        },
        {
            key: "image",

            label: "Imagen",

            description: "Imagen o vídeo de la alerta.",

            placeholder: "follow.png",

            type: "image"
        },
        {
            key: "enabled",

            label: "Activada",

            description: "Permite mostrar esta alerta.",

            type: "boolean"
        }
    ],
    subscribe: [
        {
            key: "title",

            label: "Título",

            type: "text",

            placeholder: "⭐ Nueva suscripción"
        },

        {
            key: "message",

            label: "Mensaje",

            type: "textarea",

            placeholder: "¡{user} se ha suscrito!"
        }
    ]
};

export default AlertSettings;
