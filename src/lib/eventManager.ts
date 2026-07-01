import { StreamEvent } from "@/types/events";

class EventManager {
    private clients = new Set<ReadableStreamDefaultController<string>>();

    addClient(controller: ReadableStreamDefaultController<string>) {
        this.clients.add(controller);
    }

    removeClient(controller: ReadableStreamDefaultController<string>) {
        this.clients.delete(controller);
    }

    send(event: StreamEvent) {
        const message = `data: ${JSON.stringify(event)}\n\n`;

        for (const client of this.clients) {
            client.enqueue(message);
        }

        console.log("Enviando a", this.clients.size, "clientes");
    }
}

export default new EventManager();
