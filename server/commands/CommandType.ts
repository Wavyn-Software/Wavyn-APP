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
    AlertCancel = "alert.cancel"
}
