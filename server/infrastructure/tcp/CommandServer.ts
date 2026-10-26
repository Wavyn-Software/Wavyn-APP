// server/infrastructure/tcp/CommandServer.ts

import net from "node:net";

import { AppConfig } from "@/config/app";

import type { Lifecycle } from "@/server/core/Lifecycle";
import type { Command } from "@/server/commands/Command";

import CommandBus from "@/server/commands/CommandBus";
import { CommandType } from "@/server/commands/CommandType";

type ElectronHandshake = {
    type: "electron.connect";
};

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

            socket.setEncoding("utf8");

            let buffer = "";

            socket.on("data", data => {
                buffer += data;

                let newlineIndex = buffer.indexOf("\n");

                while (newlineIndex !== -1) {
                    const line = buffer.slice(0, newlineIndex).trim();

                    buffer = buffer.slice(newlineIndex + 1);

                    if (line) {
                        void this.handleMessage(socket, line);
                    }

                    newlineIndex = buffer.indexOf("\n");
                }
            });

            socket.on("error", error => {
                console.error("[CommandServer] Error en conexión:", error);
            });

            socket.on("close", () => {
                if (this.electronSocket === socket) {
                    this.electronSocket = null;

                    console.log("[CommandServer] Electron desconectado.");
                }
            });
        });

        server.on("error", error => {
            console.error("[CommandServer] Error del servidor:", error);
        });

        const { host, port } = AppConfig.commandServer;

        server.listen(port, host, () => {
            console.log("🚀 Command Server iniciado");
            console.log(`tcp://${host}:${port}`);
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

    private async handleMessage(socket: net.Socket, rawMessage: string) {
        try {
            const message = JSON.parse(rawMessage) as ElectronHandshake | Command;

            /*
             * Conexión persistente de Electron.
             */
            if (message.type === "electron.connect") {
                this.registerElectronSocket(socket);

                return;
            }

            /*
             * Comando normal procedente de Next.js.
             */
            await this.handleCommand(socket, message as Command);
        } catch (error) {
            console.error("[CommandServer] Error procesando mensaje:", error);

            if (!socket.destroyed) {
                socket.write(
                    JSON.stringify({
                        success: false,
                        error: error instanceof Error ? error.message : String(error)
                    }) + "\n"
                );

                socket.end();
            }
        }
    }

    private registerElectronSocket(socket: net.Socket) {
        /*
         * Si había una conexión anterior de Electron,
         * la cerramos antes de sustituirla.
         */
        if (this.electronSocket && this.electronSocket !== socket && !this.electronSocket.destroyed) {
            this.electronSocket.destroy();
        }

        this.electronSocket = socket;

        console.log("[CommandServer] Electron conectado.");

        /*
         * Confirmamos la conexión.
         */
        socket.write(
            JSON.stringify({
                success: true,
                type: "electron.connected"
            }) + "\n"
        );
    }

    private async handleCommand(socket: net.Socket, command: Command) {
        try {
            const result = await CommandBus.dispatch(command);

            if (!socket.destroyed) {
                socket.write(
                    JSON.stringify({
                        success: true,
                        result
                    }) + "\n"
                );

                socket.end();
            }

            if (command.type === CommandType.ApplicationShutdown) {
                socket.once("close", () => {
                    this.shutdownListener?.();
                });
            }
        } catch (error) {
            console.error("[CommandServer] Error procesando comando:", error);

            if (!socket.destroyed) {
                socket.write(
                    JSON.stringify({
                        success: false,
                        error: error instanceof Error ? error.message : String(error)
                    }) + "\n"
                );

                socket.end();
            }
        }
    }

    sendToElectron(command: Command) {
        if (!this.electronSocket || this.electronSocket.destroyed) {
            throw new Error("Electron no está conectado al Command Server.");
        }

        this.electronSocket.write(JSON.stringify(command) + "\n");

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
