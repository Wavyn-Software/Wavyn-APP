export const SettingsKey = {
    // StreamElements
    STREAMELEMENTS_JWT: "streamelements.jwt",
    STREAMELEMENTS_CHANNEL: "streamelements.channel",
    STREAMELEMENTS_LAST_SYNC: "streamelements.last_sync",
    STREAMELEMENTS_LAST_EVENT_ID: "streamelements.last_event_id",
    STREAMELEMENTS_LAST_RECOVERY: "streamelements.last_recovery",
    STREAMELEMENTS_RECOVERY_MONTHS: "streamelements.recovery_months",

    STREAMELEMENTS_USER_ID: "streamelements.user_id",
    STREAMELEMENTS_LOGIN: "streamelements.login",
    STREAMELEMENTS_DISPLAY_NAME: "streamelements.display_name",
    STREAMELEMENTS_PROFILE_IMAGE_URL: "streamelements.profile_image_url",

    // Twitch
    TWITCH_ACCESS_TOKEN: "twitch.access_token",
    TWITCH_REFRESH_TOKEN: "twitch.refresh_token",
    TWITCH_EXPIRES_AT: "twitch.expires_at",
    TWITCH_USER_ID: "twitch.user_id",
    TWITCH_LOGIN: "twitch.login",
    TWITCH_DISPLAY_NAME: "twitch.display_name",
    TWITCH_BROADCASTER_TYPE: "twitch.broadcaster_type",
    TWITCH_PROFILE_IMAGE_URL: "twitch.profile_image_url",

    // Application
    AUTO_START: "application.auto_start",
    AUTO_OPEN_BROWSER: "application.auto_open_browser",
    START_MINIMIZED: "application.start_minimized",
    CHECK_UPDATES: "application.check_updates",

    // Server
    HTTP_PORT: "server.http_port",
    WEBSOCKET_PORT: "server.websocket_port",
    // Event overlays
    EVENT_OVERLAY: "event.overlay"
} as const;

export type SettingsKey = (typeof SettingsKey)[keyof typeof SettingsKey];
