import { AlertData } from "@/types/alerts";
import { StreamEvent } from "@/types/events";

export default function followMapper(event: StreamEvent<any>): AlertData {
    return {
        id: crypto.randomUUID(),

        type: event.type,

        title: "Nuevo Follow",

        message: event.data.user,

        duration: 5000
    };
}
