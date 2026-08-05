// server/commands/CommandServer.ts
import net from "node:net";

import CommandBus from "./CommandBus";

import type { Lifecycle } from "@/server/core/Lifecycle";
import type { Command } from "./Command";

class CommandServer implements Lifecycle {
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

        // handle listen errors (port in use) gracefully to support multiple runtimes
        this.server.on("error", (err: NodeJS.ErrnoException) => {
            if (err.code === "EADDRINUSE") {
                console.warn("⚠️ Command Server port 5182 already in use — skipping start");

                this.server = null;

                return;
            }

            console.error("Command Server error:", err);
        });

        this.server.listen(5182, "127.0.0.1", () => {
            console.log("🚀 Command Server iniciado");
            console.log("tcp://127.0.0.1:5182");
        });
    }

    shutdown() {
        this.server?.close();

        this.server = null;

        console.log("🛑 Command Server detenido");
    }
}

export default new CommandServer();
