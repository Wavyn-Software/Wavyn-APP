// server/commands/CommandBus.ts

import type { Command, CommandDataMap } from "./Command";
import type { CommandType } from "./CommandType";

type Listener = (command: Command) => void | Promise<void>;

type Handler<T extends CommandType> = (command: Command<T>) => unknown | Promise<unknown>;

class CommandBus {
    private readonly listeners = new Set<Listener>();

    private readonly handlers = new Map<CommandType, Handler<CommandType>>();

    subscribe(listener: Listener) {
        this.listeners.add(listener);

        return () => {
            this.listeners.delete(listener);
        };
    }

    register<T extends CommandType>(type: T, handler: Handler<T>) {
        this.handlers.set(type, handler as Handler<CommandType>);

        return () => {
            const current = this.handlers.get(type);

            if (current === handler) {
                this.handlers.delete(type);
            }
        };
    }

    async dispatch(command: Command): Promise<unknown> {
        const handler = this.handlers.get(command.type);

        if (handler) {
            return await handler(command);
        }

        for (const listener of this.listeners) {
            await listener(command);
        }

        return undefined;
    }
}

export default new CommandBus();
