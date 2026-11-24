// server/commands/CommandType.ts

export enum CommandType {
    StreamElementsConnect = "streamelements.connect",
    StreamElementsDisconnect = "streamelements.disconnect",

    ApplicationStatusRefresh = "application.status.refresh",
    ApplicationGetConfiguration = "application.configuration.get",
    ApplicationSettingsUpdate = "application.settings.update",
    ApplicationRestart = "application.restart",
    ApplicationShutdown = "application.shutdown",

    ApplicationUpdate = "application.update",
    ApplicationUpdateStatus = "application.update.status",
    ApplicationUpdateInstall = "application.update.install",

    StorageImport = "storage.import",

    AlertReplay = "alert.replay",
    AlertCancel = "alert.cancel",

    RedemptionResolve = "redemption.resolve",

    /** Se ha conectado o desconectado la cuenta de Twitch o Kick: se vuelven a escuchar sus eventos. */
    PlatformAccountChanged = "platform.account.changed",

    /** Dashboard: vuelve a conectar StreamElements y los eventos de una plataforma (o de todas). */
    PlatformReconnect = "platform.reconnect",

    /** Dashboard: comprueba el estado sin cortar nada; solo arranca lo que esté parado. */
    PlatformCheck = "platform.check"
}
