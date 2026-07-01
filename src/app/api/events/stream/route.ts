import eventManager from "@/lib/eventManager";

export async function GET() {
    const stream = new ReadableStream<string>({
        start(controller) {
            eventManager.addClient(controller);
        },

        cancel(controller) {
            eventManager.removeClient(controller);
        }
    });

    return new Response(stream, {
        headers: {
            "Content-Type": "text/event-stream",

            "Cache-Control": "no-cache",

            Connection: "keep-alive"
        }
    });
}
