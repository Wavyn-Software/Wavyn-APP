import EventBus from "./ServerEventBus";
import AlertService from "@/server/services/AlertService";
import ServerEventType from "./ServerEventType";

EventBus.subscribe<{
    user: string;
}>(
    ServerEventType.Follow,

    payload => {
        AlertService.handleFollow(payload.user);
    }
);
