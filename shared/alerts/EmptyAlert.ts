// shared/alerts/EmptyAlert.ts

import StreamElementsEventType from "@/server/modules/streamelements/StreamElementsEventType";
import type { AlertDefinition } from "./AlertDefinition";

const EmptyAlert: AlertDefinition = {
    id: StreamElementsEventType.None,

    title: "Sin alertas",

    icon: "ℹ️",

    variables: [],

    settings: {
        id: "none",

        title: "Sin alertas",

        icon: "ℹ️",

        fields: []
    }
};

export default EmptyAlert;
