// shared/settings/SettingsKey.ts

export const SettingsKey = {
    // StreamElements
    STREAMELEMENTS_RECOVERY_MONTHS: "streamelements.recovery_months",

    STREAMELEMENTS_TWITCH_JWT: "streamelements.twitch.jwt",
    STREAMELEMENTS_TWITCH_CHANNEL: "streamelements.twitch.channel",
    STREAMELEMENTS_TWITCH_LAST_SYNC: "streamelements.twitch.last_sync",
    STREAMELEMENTS_TWITCH_LAST_EVENT_ID: "streamelements.twitch.last_event_id",
    STREAMELEMENTS_TWITCH_LAST_RECOVERY: "streamelements.twitch.last_recovery",

    STREAMELEMENTS_KICK_JWT: "streamelements.kick.jwt",
    STREAMELEMENTS_KICK_CHANNEL: "streamelements.kick.channel",
    STREAMELEMENTS_KICK_LAST_SYNC: "streamelements.kick.last_sync",
    STREAMELEMENTS_KICK_LAST_EVENT_ID: "streamelements.kick.last_event_id",
    STREAMELEMENTS_KICK_LAST_RECOVERY: "streamelements.kick.last_recovery",

    STREAMELEMENTS_YOUTUBE_JWT: "streamelements.youtube.jwt",
    STREAMELEMENTS_YOUTUBE_CHANNEL: "streamelements.youtube.channel",
    STREAMELEMENTS_YOUTUBE_LAST_SYNC: "streamelements.youtube.last_sync",
    STREAMELEMENTS_YOUTUBE_LAST_EVENT_ID: "streamelements.youtube.last_event_id",
    STREAMELEMENTS_YOUTUBE_LAST_RECOVERY: "streamelements.youtube.last_recovery",

    STREAMELEMENTS_TWITCH_USER_ID: "streamelements.twitch.user_id",
    STREAMELEMENTS_TWITCH_LOGIN: "streamelements.twitch.login",
    STREAMELEMENTS_TWITCH_DISPLAY_NAME: "streamelements.twitch.display_name",
    STREAMELEMENTS_TWITCH_PROFILE_IMAGE_URL: "streamelements.twitch.profile_image_url",
    STREAMELEMENTS_TWITCH_WIDGET_MODERATION_URL: "streamelements.twitch.widget_moderation_url",
    STREAMELEMENTS_TWITCH_WIDGET_MODERATION_CLIENT_ID: "streamelements.twitch.widget_moderation_client_id",
    STREAMELEMENTS_TWITCH_WIDGET_MODERATION_ACCESS_TOKEN: "streamelements.twitch.widget_moderation_access_token",
    STREAMELEMENTS_TWITCH_WIDGET_MODERATION_REFRESH_TOKEN: "streamelements.twitch.widget_moderation_refresh_token",
    STREAMELEMENTS_TWITCH_WIDGET_MODERATION_EXPIRES_AT: "streamelements.twitch.widget_moderation_expires_at",

    STREAMELEMENTS_KICK_USER_ID: "streamelements.kick.user_id",
    STREAMELEMENTS_KICK_LOGIN: "streamelements.kick.login",
    STREAMELEMENTS_KICK_DISPLAY_NAME: "streamelements.kick.display_name",
    STREAMELEMENTS_KICK_PROFILE_IMAGE_URL: "streamelements.kick.profile_image_url",
    STREAMELEMENTS_KICK_WIDGET_MODERATION_URL: "streamelements.kick.widget_moderation_url",
    STREAMELEMENTS_KICK_WIDGET_MODERATION_CLIENT_ID: "streamelements.kick.widget_moderation_client_id",
    STREAMELEMENTS_KICK_WIDGET_MODERATION_ACCESS_TOKEN: "streamelements.kick.widget_moderation_access_token",
    STREAMELEMENTS_KICK_WIDGET_MODERATION_REFRESH_TOKEN: "streamelements.kick.widget_moderation_refresh_token",
    STREAMELEMENTS_KICK_WIDGET_MODERATION_EXPIRES_AT: "streamelements.kick.widget_moderation_expires_at",

    STREAMELEMENTS_YOUTUBE_USER_ID: "streamelements.youtube.user_id",
    STREAMELEMENTS_YOUTUBE_LOGIN: "streamelements.youtube.login",
    STREAMELEMENTS_YOUTUBE_DISPLAY_NAME: "streamelements.youtube.display_name",
    STREAMELEMENTS_YOUTUBE_PROFILE_IMAGE_URL: "streamelements.youtube.profile_image_url",
    STREAMELEMENTS_YOUTUBE_WIDGET_MODERATION_URL: "streamelements.youtube.widget_moderation_url",
    STREAMELEMENTS_YOUTUBE_WIDGET_MODERATION_CLIENT_ID: "streamelements.youtube.widget_moderation_client_id",
    STREAMELEMENTS_YOUTUBE_WIDGET_MODERATION_ACCESS_TOKEN: "streamelements.youtube.widget_moderation_access_token",
    STREAMELEMENTS_YOUTUBE_WIDGET_MODERATION_REFRESH_TOKEN: "streamelements.youtube.widget_moderation_refresh_token",
    STREAMELEMENTS_YOUTUBE_WIDGET_MODERATION_EXPIRES_AT: "streamelements.youtube.widget_moderation_expires_at",

    // Application
    AUTO_START: "application.auto_start",
    AUTO_OPEN_BROWSER: "application.auto_open_browser",
    AUTO_DOWNLOAD_UPDATES: "application.auto_download_updates",
    UPDATE_ON_START: "application.update_on_start",
    SHARE_MODERATION_LOG: "application.share_moderation_log",
    SEND_ERRORS: "application.send_errors",
    START_MINIMIZED: "application.start_minimized",
    CHECK_UPDATES: "application.check_updates",

    // Alerts
    /** Segundos de directo tras los que las alertas pausadas se reanudan solas; 0, nunca. */
    ALERTS_AUTO_RESUME_SECONDS: "alerts.autoResumeSeconds",

    // Server
    HTTP_PORT: "server.http_port",
    WEBSOCKET_PORT: "server.websocket_port",

    // Event overlays
    EVENT_OVERLAY: "event.overlay",
    TIMERS_OVERLAY: "timers.overlay",
    TTS_OVERLAY: "tts.overlay",

    // Social media overlays
    SOCIAL_MEDIA_OVERLAY: "social-media.overlay",
    POLLS_OVERLAY: "polls.overlay",
    PREDICTIONS_OVERLAY: "predictions.overlay",

    // Chat overlay
    CHAT_OVERLAY: "chat.overlay",
    WA_CHAT_OVERLAY: "wa-chat.overlay",
    LINEAL_CHAT_OVERLAY: "lineal-chat.overlay",
    MULTI_CHAT_OVERLAY: "multi-chat.overlay",
    VERTICAL_CHAT_OVERLAY: "vertical-chat.overlay",

    // Overlays
    STARTING_SOON_OVERLAY: "starting-soon.overlay",
    BE_RIGHT_BACK_OVERLAY: "be-right-back.overlay",
    ENDING_OVERLAY: "ending.overlay"
} as const;

export type SettingsKey = (typeof SettingsKey)[keyof typeof SettingsKey];

export type StreamElementsPlatformField =
    | "jwt"
    | "channel"
    | "last_sync"
    | "last_event_id"
    | "last_recovery"
    | "user_id"
    | "login"
    | "display_name"
    | "profile_image_url"
    | "widget_moderation_url"
    | "widget_moderation_client_id"
    | "widget_moderation_access_token"
    | "widget_moderation_refresh_token"
    | "widget_moderation_expires_at";

/**
 * Clave `streamelements.<plataforma>.<campo>` de una plataforma.
 */
export function streamElementsKey(platform: "twitch" | "kick" | "youtube", field: StreamElementsPlatformField) {
    return `streamelements.${platform}.${field}` as SettingsKey;
}
