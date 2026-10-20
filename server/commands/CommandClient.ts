// server/commands/CommandClient.ts
import net from "node:net";

import type { Command } from "./Command";

class CommandClient {
    dispatch(command: Command) {
        return new Promise<void>((resolve, reject) => {
            const socket = net.createConnection(
                {
                    host: "127.0.0.1",

                    port: 5182
                },
                () => {
                    // CommandServer procesa cada comando al recibir un salto de línea.
                    socket.write(`${JSON.stringify(command)}\n`);
                }
            );

            socket.on("data", buffer => {
                try {
                    const response = JSON.parse(buffer.toString()) as {
                        success: boolean;

                        error?: string;
                    };

                    socket.end();

                    if (!response.success) {
                        reject(new Error(response.error ?? "Error ejecutando comando."));

                        return;
                    }

                    resolve();
                } catch (error) {
                    reject(error);
                }
            });

            socket.on("error", reject);
        });
    }
}

export default new CommandClient();
