// server/commands/CommandServer.ts
import net from "node:net";

import CommandBus from "./CommandBus";

import type { Command } from "./Command";

class CommandServer {
    private server: net.Server | null = null;

    initialize() {
        if (this.server) {
            return;
        }

        this.server = net.createServer(socket => {
            socket.on("data", async buffer => {
                try {
                    const command = JSON.parse(buffer.toString()) as Command;

                    await CommandBus.dispatch(command);

                    socket.write(
                        JSON.stringify({
                            success: true
                        })
                    );
                } catch (error) {
                    socket.write(
                        JSON.stringify({
                            success: false,

                            error: error instanceof Error ? error.message : String(error)
                        })
                    );
                }

                socket.end();
            });
        });

        this.server.listen(5182, "127.0.0.1", () => {
            console.log("🚀 Command Server iniciado");
            console.log("tcp://127.0.0.1:5182");
        });
    }
}

export default new CommandServer();
