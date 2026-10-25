// server/events/register.ts

import AlertService from "@/server/modules/alerts/services/AlertService";
import StreamElementsEventType from "@/server/modules/streamelements/StreamElementsEventType";
import EventBus from "./ServerEventBus";

/**
 * Cada evento de StreamElements genera su alerta correspondiente.
 */
const ALERT_HANDLERS: Partial<Record<StreamElementsEventType, (payload: never) => void>> = {
    [StreamElementsEventType.Follow]: payload => AlertService.handleFollow(payload),
    [StreamElementsEventType.Subscribe]: payload => AlertService.handleSubscribe(payload),
    [StreamElementsEventType.Raid]: payload => AlertService.handleRaid(payload),
    [StreamElementsEventType.Tip]: payload => AlertService.handleTip(payload),
    [StreamElementsEventType.Cheer]: payload => AlertService.handleCheer(payload),
    [StreamElementsEventType.SubscribeGifted]: payload => AlertService.handleSubscribeGifted(payload),
    [StreamElementsEventType.SubscribePrime]: payload => AlertService.handleSubscribePrime(payload)
};

for (const [type, handler] of Object.entries(ALERT_HANDLERS)) {
    EventBus.subscribe(type as StreamElementsEventType, handler);
}
