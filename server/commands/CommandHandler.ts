// server/commands/CommandHandler.ts
import CommandBus from "./CommandBus";
import { CommandType } from "./CommandType";

import StreamElementsConnectionManager from "@/server/services/StreamElementsConnectionManager";

class CommandHandler {
    initialize() {
        CommandBus.subscribe(async command => {
            switch (command.type) {
                case CommandType.StreamElementsConnect:
                    await StreamElementsConnectionManager.connect();
                    break;

                case CommandType.StreamElementsDisconnect:
                    StreamElementsConnectionManager.disconnect();
                    break;

                case CommandType.ApplicationStatusRefresh:
                    StreamElementsConnectionManager.refreshStatus();
                    break;
            }
        });
    }
}

export default new CommandHandler();
