import net from "node:net";

import type { Lifecycle } from "@/server/core/Lifecycle";

import type { Command } from "@/server/commands/Command";

import CommandBus from "@/server/commands/CommandBus";

import { CommandType } from "@/server/commands/CommandType";

class CommandServer implements Lifecycle {
    private server: net.Server | null = null;

    private electronSocket: net.Socket | null = null;

    private shutdownListener: (() => void) | null = null;

    initialize() {
        if (this.server) {
            return;
        }

        const server = net.createServer(socket => {
            console.log("[CommandServer] Nueva conexión TCP.");

            if (!this.electronSocket) {
                this.electronSocket = socket;

                console.log("[CommandServer] Electron conectado.");
            }

            socket.on("error", error => {
                console.error("[CommandServer] Error en conexión:", error);
            });

            socket.on("close", () => {
                if (this.electronSocket === socket) {
                    this.electronSocket = null;

                    console.log("[CommandServer] Electron desconectado.");
                }
            });

            socket.on("data", buffer => {
                const data = Buffer.isBuffer(buffer) ? buffer : Buffer.from(buffer);

                void this.handleCommand(socket, data);
            });
        });

        server.on("error", error => {
            console.error("[CommandServer] Error del servidor:", error);
        });

        server.listen(5182, "127.0.0.1", () => {
            console.log("🚀 Command Server iniciado");
            console.log("tcp://127.0.0.1:5182");
        });

        this.server = server;
    }

    onShutdownRequested(listener: () => void) {
        this.shutdownListener = listener;

        return () => {
            if (this.shutdownListener === listener) {
                this.shutdownListener = null;
            }
        };
    }

    private async handleCommand(socket: net.Socket, buffer: Buffer) {
        try {
            const command = JSON.parse(buffer.toString()) as Command;

            const result = await CommandBus.dispatch(command);

            socket.end(
                JSON.stringify({
                    success: true,
                    result
                })
            );

            if (command.type === CommandType.ApplicationShutdown) {
                socket.once("close", () => {
                    this.shutdownListener?.();
                });
            }
        } catch (error) {
            console.error("[CommandServer] Error procesando comando:", error);

            socket.end(
                JSON.stringify({
                    success: false,
                    error: error instanceof Error ? error.message : String(error)
                })
            );
        }
    }

    sendToElectron(command: Command) {
        if (!this.electronSocket || this.electronSocket.destroyed) {
            throw new Error("Electron no está conectado al Command Server.");
        }

        this.electronSocket.write(JSON.stringify(command));

        console.log(`[CommandServer] Comando enviado a Electron: ${command.type}`);
    }

    async shutdown() {
        const server = this.server;

        if (!server) {
            return;
        }

        this.server = null;

        if (this.electronSocket) {
            this.electronSocket.destroy();
            this.electronSocket = null;
        }

        await new Promise<void>(resolve => {
            server.close(error => {
                if (error) {
                    console.error("[CommandServer] Error cerrando servidor:", error);
                }

                resolve();
            });
        });

        console.log("🛑 Command Server cerrado");
    }
}

export default new CommandServer();
