// server/commands/CommandClient.ts
import net from "node:net";

import { AppConfig } from "@/config/app";

import type { Command } from "./Command";

interface CommandResponse<T> {
    success: boolean;

    result?: T;

    error?: string;
}

/**
 * Envía comandos al servidor de la aplicación (CommandServer) por TCP, como
 * hacen las rutas de la API (server/http/api), que vienen de Next.js y
 * todavía no llaman a los servicios directamente. Devuelve el resultado del
 * comando o lanza un error con el mensaje del servidor.
 */
class CommandClient {
    dispatch<T = unknown>(command: Command) {
        return new Promise<T>((resolve, reject) => {
            const socket = net.createConnection(AppConfig.commandServer, () => {
                // CommandServer procesa cada comando al recibir un salto de línea.
                socket.write(`${JSON.stringify(command)}\n`);
            });

            let buffer = "";

            socket.setEncoding("utf8");

            socket.on("data", data => {
                buffer += data;
            });

            // El servidor cierra la conexión después de responder.
            socket.on("end", () => {
                let response: CommandResponse<T>;

                try {
                    response = JSON.parse(buffer) as CommandResponse<T>;
                } catch {
                    reject(new Error("El servidor de comandos devolvió una respuesta no válida."));
                    return;
                }

                if (!response.success) {
                    reject(new Error(response.error ?? "Error ejecutando comando."));
                    return;
                }

                resolve(response.result as T);
            });

            socket.on("error", reject);
        });
    }
}

export default new CommandClient();
