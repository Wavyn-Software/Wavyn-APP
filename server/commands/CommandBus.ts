// server/commands/CommandBus.ts

import type { Command } from "./Command";

type Listener = (command: Command) => void | Promise<void>;

class CommandBus {
    private readonly listeners = new Set<Listener>();

    subscribe(listener: Listener) {
        this.listeners.add(listener);

        return () => {
            this.listeners.delete(listener);
        };
    }

    async dispatch(command: Command) {
        for (const listener of this.listeners) {
            await listener(command);
        }
    }
}

export default new CommandBus();
