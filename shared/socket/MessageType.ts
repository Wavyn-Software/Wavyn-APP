// shared/socket/MessageType.ts

export enum MessageType {
    // Dashboard
    DashboardFollow = "dashboard.follow",
    DashboardSubscribe = "dashboard.subscribe",
    DashboardRaid = "dashboard.raid",
    DashboardTip = "dashboard.tip",
    DashboardCheer = "dashboard.cheer",
    DashboardSubscribeGifted = "dashboard.subscribe-gifted",
    DashboardSubscribePrime = "dashboard.subscribe-prime",
    DashboardRedemption = "dashboard.redemption",
    DashboardKicks = "dashboard.kicks",

    // Alertas
    AlertShow = "alert.show",
    AlertEnd = "alert.end",
    AlertAudioEnded = "alert.audio-ended",
    AlertsUpdated = "alerts.updated",
    AlertOverlayConnect = "alert.overlay.connect",
    AlertOverlayDisconnect = "alert.overlay.disconnect",
    AlertOverlayGetStatus = "alert.overlay.get-status",
    AlertOverlayStatus = "alert.overlay.status",

    // Scheduler
    AlertSchedulerPause = "alert.scheduler.pause",
    AlertSchedulerResume = "alert.scheduler.resume",
    AlertSchedulerStatus = "alert.scheduler.status",
    AlertSchedulerGetStatus = "alert.scheduler.get-status",

    // Event
    EventSettingsUpdated = "event.settings.updated",

    // Temporizadores
    TimersSettingsUpdated = "timers.settings.updated",
    /** Cómo van: al iniciar, pausar o alargar alguno. */
    TimersState = "timers.state",

    // Texto a voz
    TtsSettingsUpdated = "tts.settings.updated",
    /** Un texto que tiene que leer el overlay. */
    TtsSpeak = "tts.speak",
    TtsOverlayConnect = "tts.overlay.connect",
    TtsOverlayDisconnect = "tts.overlay.disconnect",

    // Social Media
    SocialMediaSettingsUpdated = "social-media.settings.updated",
    PollsSettingsUpdated = "polls.settings.updated",
    PredictionsSettingsUpdated = "predictions.settings.updated",

    // Chat
    ChatCacheGet = "chat.cache.get",
    ChatCacheState = "chat.cache.state",
    ChatCacheRemove = "chat.cache.remove",
    ChatCacheRemoveByUser = "chat.cache.remove-by-user",
    ChatCacheClear = "chat.cache.clear",
    ChatMessage = "chat.message",
    /** Los comandos que se han hecho en el canal desde Wavyn - Moderation. */
    ChatCommands = "chat.commands",
    ChatSettingsUpdated = "chat.settings.updated",
    AutoModMessageHeld = "chat.automod.held",
    RedemptionUpdated = "chat.redemption.updated",
    LinealChatSettingsUpdated = "lineal-chat.settings.updated",
    WaChatSettingsUpdated = "wa-chat.settings.updated",
    MultiChatSettingsUpdated = "multi-chat.settings.updated",
    VerticalChatSettingsUpdated = "vertical-chat.settings.updated",

    // Status
    ApplicationGetStatus = "application.get-status",
    ApplicationStatus = "application.status",
    ApplicationStatusUpdated = "application.status.updated",
    AplicationUpdateAvailable = "application.update-available",
    /** Se ha desconectado sola la cuenta de una plataforma (token no renovable, faltan permisos): hay que reconectarla. */
    PlatformDisconnected = "application.platform-disconnected",

    /** Se ha cambiado el idioma en los ajustes: todas las páginas y los overlays abiertos cambian también. */
    LanguageChanged = "application.language-changed",

    /** Un ajuste de un overlay cambiado desde fuera de su panel: { overlay, changes } (desktop/src/server/controls.rs). */
    OverlayChanged = "overlay.changed",

    /** Lo que se puede controlar desde un Stream Deck u otro programa: se pide y llega cada vez que cambia algo. */
    ControlsSubscribe = "controls.subscribe",
    ControlsState = "controls.state",

    // StreamElements
    StreamElementsModeration = "streamelements.moderation",

    // Moderación
    /** Hay una acción nueva en el historial de moderación: los paneles lo vuelven a leer. */
    ModerationLogUpdated = "moderation.log.updated",

    // Overlays
    StartingSoonSettingsUpdated = "starting-soon.settings.updated",
    BeRightBackSettingsUpdated = "be-right-back.settings.updated",
    EndingSettingsUpdated = "ending.settings.updated"
}
