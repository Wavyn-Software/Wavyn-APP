// server/commands/Command.ts

import type { RedemptionAction } from "@/shared/models/Redemption";
import type { Platform } from "@/shared/platform/Platform";

import { CommandType } from "./CommandType";

export interface CommandDataMap {
    [CommandType.StreamElementsConnect]: {
        platform: Platform;
    };

    [CommandType.StreamElementsDisconnect]: {
        platform: Platform;
    };

    [CommandType.ApplicationStatusRefresh]: undefined;

    [CommandType.ApplicationGetConfiguration]: undefined;

    [CommandType.ApplicationSettingsUpdate]: {
        autoStart: boolean;
    };

    [CommandType.ApplicationRestart]: undefined;

    [CommandType.ApplicationShutdown]: undefined;

    [CommandType.ApplicationUpdate]: undefined;

    [CommandType.ApplicationUpdateStatus]: undefined;

    [CommandType.ApplicationUpdateInstall]: {
        installerPath: string;
    };

    [CommandType.StorageImport]: {
        filePath: string;
    };

    [CommandType.AlertReplay]: {
        id: string;
    };

    [CommandType.AlertCancel]: {
        id: string;
    };

    [CommandType.RedemptionResolve]: {
        platform: Platform;
        id: string;
        action: RedemptionAction;
    };

    [CommandType.PlatformAccountChanged]: {
        platform: Platform;
        /** Solo en las desconexiones automáticas (OAuthDisconnectService): se avisa a los paneles para que la reconecten. */
        disconnectReason?: string;
    };

    /** Sin plataforma: todas (tarjeta de la aplicación). */
    [CommandType.PlatformReconnect]: {
        platform?: Platform;
    };

    [CommandType.PlatformCheck]: {
        platform?: Platform;
    };
}

export type Command<T extends CommandType = CommandType> = {
    type: T;
    data?: CommandDataMap[T];
};
