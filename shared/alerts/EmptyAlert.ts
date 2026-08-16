// shared/alerts/EmptyAlert.ts

import type { AlertDefinition } from "./AlertDefinition";

const EmptyAlert: AlertDefinition = {
    id: "none",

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
