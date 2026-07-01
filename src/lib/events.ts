import { StreamEvent } from "@/types/events";

const clients = new Set<ReadableStreamDefaultController>();

export function subscribe(controller: ReadableStreamDefaultController) {
    clients.add(controller);
}

export function unsubscribe(controller: ReadableStreamDefaultController) {
    clients.delete(controller);
}

export function broadcast(event: StreamEvent) {
    const data = `data: ${JSON.stringify(event)}\n\n`;

    clients.forEach(client => {
        client.enqueue(data);
    });
}
