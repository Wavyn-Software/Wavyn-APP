// server/services/ApplicationService.ts

import CommandBus from "@/server/commands/CommandBus";

import { CommandType } from "@/server/commands/CommandType";

class ApplicationService {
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

    async shutdown() {
        await this.disconnectStreamElements();
    }
}

export default new ApplicationService();
