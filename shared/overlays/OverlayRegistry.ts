// shared/overlays/OverlayRegistry.ts

import { t } from "@wavyn/core/i18n";
import { DEFAULT_CHAT_OVERLAY_SETTINGS } from "@/shared/models/ChatOverlaySettings";
import { DEFAULT_CUSTOM_CODE_OVERLAY_SETTINGS } from "@/shared/models/CustomCodeOverlaySettings";
import { DEFAULT_EVENT_OVERLAY_SETTINGS } from "@/shared/models/EventOverlaySettings";
import { DEFAULT_LINEAL_CHAT_OVERLAY_SETTINGS } from "@/shared/models/LinealChatOverlaySettings";
import { DEFAULT_MULTI_CHAT_OVERLAY_SETTINGS } from "@/shared/models/MultiChatSettings";
import { DEFAULT_POLLS_OVERLAY_SETTINGS, DEFAULT_PREDICTIONS_OVERLAY_SETTINGS } from "@/shared/models/PollsOverlaySettings";
import { DEFAULT_SOCIAL_MEDIA_SETTINGS } from "@/shared/models/SocialMediaSettings";
import { DEFAULT_TIMERS_SETTINGS } from "@/shared/models/TimersSettings";
import { DEFAULT_TTS_SETTINGS } from "@/shared/models/TtsSettings";
import { DEFAULT_VERTICAL_CHAT_OVERLAY_SETTINGS } from "@/shared/models/VerticalChatOverlaySettings";
import { DEFAULT_WACHAT_OVERLAY_SETTINGS } from "@/shared/models/WaChatOverlaySettings";
import { SettingsKey } from "@/shared/settings/SettingsKey";
import { MessageType } from "@/shared/socket/MessageType";

export interface OverlayDefinition<T extends object> {
    /** Clave en la tabla de ajustes donde se guarda el JSON. */
    settingsKey: SettingsKey;

    defaults: T;

    /** Ruta de la API que lee y guarda los ajustes. */
    endpoint: string;

    /** Nombre para los registros. */
    label: string;

    /** Mensaje del socket con el que se avisa a los overlays de un cambio. */
    updatedMessage: MessageType;
}

/**
 * Todos los datos de cada overlay configurable en un solo sitio:
 * los usan las rutas de la API, los hooks del cliente y el servidor WebSocket.
 */
export const OVERLAYS = {
    chat: {
        settingsKey: SettingsKey.CHAT_OVERLAY,
        defaults: DEFAULT_CHAT_OVERLAY_SETTINGS,
        endpoint: "/api/chat/settings",
        label: "Chat",
        updatedMessage: MessageType.ChatSettingsUpdated
    },

    "wa-chat": {
        settingsKey: SettingsKey.WA_CHAT_OVERLAY,
        defaults: DEFAULT_WACHAT_OVERLAY_SETTINGS,
        endpoint: "/api/wa-chat/settings",
        label: "WA Chat",
        updatedMessage: MessageType.WaChatSettingsUpdated
    },

    "lineal-chat": {
        settingsKey: SettingsKey.LINEAL_CHAT_OVERLAY,
        defaults: DEFAULT_LINEAL_CHAT_OVERLAY_SETTINGS,
        endpoint: "/api/lineal-chat/settings",
        label: "Lineal Chat",
        updatedMessage: MessageType.LinealChatSettingsUpdated
    },

    "multi-chat": {
        settingsKey: SettingsKey.MULTI_CHAT_OVERLAY,
        defaults: DEFAULT_MULTI_CHAT_OVERLAY_SETTINGS,
        endpoint: "/api/multi-chat/settings",
        label: "Multi Chat",
        updatedMessage: MessageType.MultiChatSettingsUpdated
    },

    "vertical-chat": {
        settingsKey: SettingsKey.VERTICAL_CHAT_OVERLAY,
        defaults: DEFAULT_VERTICAL_CHAT_OVERLAY_SETTINGS,
        endpoint: "/api/vertical-chat/settings",
        label: "Vertical Chat",
        updatedMessage: MessageType.VerticalChatSettingsUpdated
    },

    event: {
        settingsKey: SettingsKey.EVENT_OVERLAY,
        defaults: DEFAULT_EVENT_OVERLAY_SETTINGS,
        endpoint: "/api/event",
        get label() {
            return t("app.overlayRegistry.event");
        },
        updatedMessage: MessageType.EventSettingsUpdated
    },

    timers: {
        settingsKey: SettingsKey.TIMERS_OVERLAY,
        defaults: DEFAULT_TIMERS_SETTINGS,
        endpoint: "/api/timers/settings",
        get label() {
            return t("app.overlayRegistry.timers");
        },
        updatedMessage: MessageType.TimersSettingsUpdated
    },

    tts: {
        settingsKey: SettingsKey.TTS_OVERLAY,
        defaults: DEFAULT_TTS_SETTINGS,
        endpoint: "/api/tts/settings",
        get label() {
            return t("app.overlayRegistry.tts");
        },
        updatedMessage: MessageType.TtsSettingsUpdated
    },

    "social-media": {
        settingsKey: SettingsKey.SOCIAL_MEDIA_OVERLAY,
        defaults: DEFAULT_SOCIAL_MEDIA_SETTINGS,
        endpoint: "/api/social-media",
        get label() {
            return t("app.overlayRegistry.socialMedia");
        },
        updatedMessage: MessageType.SocialMediaSettingsUpdated
    },

    polls: {
        settingsKey: SettingsKey.POLLS_OVERLAY,
        defaults: DEFAULT_POLLS_OVERLAY_SETTINGS,
        endpoint: "/api/polls/settings",
        get label() {
            return t("pollsSection.polls");
        },
        updatedMessage: MessageType.PollsSettingsUpdated
    },

    predictions: {
        settingsKey: SettingsKey.PREDICTIONS_OVERLAY,
        defaults: DEFAULT_PREDICTIONS_OVERLAY_SETTINGS,
        endpoint: "/api/predictions/settings",
        get label() {
            return t("pollsSection.predictions");
        },
        updatedMessage: MessageType.PredictionsSettingsUpdated
    },

    "starting-soon": {
        settingsKey: SettingsKey.STARTING_SOON_OVERLAY,
        defaults: DEFAULT_CUSTOM_CODE_OVERLAY_SETTINGS,
        endpoint: "/api/starting-soon",
        label: "Starting Soon",
        updatedMessage: MessageType.StartingSoonSettingsUpdated
    },

    ending: {
        settingsKey: SettingsKey.ENDING_OVERLAY,
        defaults: DEFAULT_CUSTOM_CODE_OVERLAY_SETTINGS,
        endpoint: "/api/ending",
        label: "Ending",
        updatedMessage: MessageType.EndingSettingsUpdated
    },

    "be-right-back": {
        settingsKey: SettingsKey.BE_RIGHT_BACK_OVERLAY,
        defaults: DEFAULT_CUSTOM_CODE_OVERLAY_SETTINGS,
        endpoint: "/api/be-right-back",
        label: "Be Right Back",
        updatedMessage: MessageType.BeRightBackSettingsUpdated
    }
} satisfies Record<string, OverlayDefinition<object>>;

export type OverlayId = keyof typeof OVERLAYS;

export type OverlaySettingsOf<K extends OverlayId> = (typeof OVERLAYS)[K]["defaults"];
