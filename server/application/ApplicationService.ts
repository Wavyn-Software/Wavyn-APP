// server/services/ApplicationService.ts

import CommandBus from "@/server/commands/CommandBus";

import { CommandType } from "@/server/commands/CommandType";

class ApplicationService {
    async refreshStatus() {
        await CommandBus.dispatch({
            type: CommandType.ApplicationStatusRefresh
        });
    }

    async connectStreamElements() {
        await CommandBus.dispatch({
            type: CommandType.StreamElementsConnect
        });
    }

    async disconnectStreamElements() {
        await CommandBus.dispatch({
            type: CommandType.StreamElementsDisconnect
        });
    }
}

export default new ApplicationService();
