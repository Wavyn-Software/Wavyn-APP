// shared/alerts/EmptyAlert.ts

import { t } from "@wavyn/core/i18n";
import StreamElementsEventType from "@/shared/alerts/StreamElementsEventType";
import type { AlertDefinition } from "./AlertDefinition";

const EmptyAlert: AlertDefinition = {
    id: StreamElementsEventType.None,

    get title() {
        return t("app.emptyAlert.noAlerts");
    },

    icon: "ℹ️",

    variables: [],

    settings: {
        id: "none",

        get title() {
            return t("app.emptyAlert.noAlerts");
        },

        icon: "ℹ️",

        fields: []
    }
};

export default EmptyAlert;
