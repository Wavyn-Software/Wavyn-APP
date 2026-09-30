// shared/alerts/AlertThresholds.ts

import StreamElementsEventType from "@/server/modules/streamelements/StreamElementsEventType";

export const ALERT_THRESHOLD_MINIMUMS: Partial<Record<StreamElementsEventType, number>> = {
    [StreamElementsEventType.Cheer]: 1,
    [StreamElementsEventType.Raid]: 1,
    [StreamElementsEventType.SubscribeGifted]: 1,
    [StreamElementsEventType.Tip]: 0.01
};
