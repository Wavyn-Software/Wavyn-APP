// server/commands/CommandType.ts

export enum CommandType {
    StreamElementsConnect = "streamelements.connect",

    StreamElementsDisconnect = "streamelements.disconnect",

    ApplicationStatusRefresh = "application.status.refresh",

    ApplicationRestart = "application.restart",

    ApplicationShutdown = "application.shutdown"
}
