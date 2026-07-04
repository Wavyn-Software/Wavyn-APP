import { AlertProvider } from "./AlertProvider";

interface Payload {
    user: string;
}

export default class FollowProvider implements AlertProvider<Payload> {
    readonly provider = "dashboard";

    readonly type = "follow";

    priority() {
        return 0;
    }

    build(payload: Payload) {
        return {
            title: "Nuevo Follow",

            message: `${payload.user} acaba de seguir`
        };
    }
}
