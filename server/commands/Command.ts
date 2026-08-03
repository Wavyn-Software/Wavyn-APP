// server/commands/Command.ts

import type { CommandType } from "./CommandType";

export interface Command<T = unknown> {
    type: CommandType;

    data?: T;
}
