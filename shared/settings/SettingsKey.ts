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

    // Application
    AUTO_START: "application.auto_start",
    START_MINIMIZED: "application.start_minimized",
    CHECK_UPDATES: "application.check_updates",

    // Server
    HTTP_PORT: "server.http_port",
    WEBSOCKET_PORT: "server.websocket_port"
} as const;

export type SettingsKey = (typeof SettingsKey)[keyof typeof SettingsKey];
