// server/commands/CommandBus.ts

import type { Command } from "./Command";
import type { CommandType } from "./CommandType";

type Listener = (command: Command) => void | Promise<void>;

type Handler<T extends Command = Command> = (command: T) => void | Promise<void>;

class CommandBus {
    private readonly listeners = new Set<Listener>();

    private readonly handlers = new Map<CommandType, Handler>();

    subscribe(listener: Listener) {
        this.listeners.add(listener);

        return () => {
            this.listeners.delete(listener);
        };
    }

    register<T extends Command>(type: T["type"], handler: Handler<T>) {
        this.handlers.set(type, handler as Handler);

        return () => {
            const current = this.handlers.get(type);

            if (current === handler) {
                this.handlers.delete(type);
            }
        };
    }

    async dispatch(command: Command) {
        const handler = this.handlers.get(command.type);

        if (handler) {
            await handler(command);

            return;
        }

        // Compatibilidad temporal con el sistema antiguo.
        for (const listener of this.listeners) {
            await listener(command);
        }
    }
}

export default new CommandBus();
