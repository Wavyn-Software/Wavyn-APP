// server/commands/CommandType.ts

export enum CommandType {
    StreamElementsConnect = "streamelements.connect",
    StreamElementsDisconnect = "streamelements.disconnect",

    ApplicationStatusRefresh = "application.status.refresh",
    ApplicationGetConfiguration = "application.configuration.get",
    ApplicationRestart = "application.restart",
    ApplicationShutdown = "application.shutdown",

    ApplicationUpdate = "application.update",
    ApplicationUpdateStatus = "application.update.status",
    ApplicationUpdateInstall = "application.update.install",

    StorageImport = "storage.import"
}
