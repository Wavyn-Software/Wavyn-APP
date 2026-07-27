import assert from "node:assert/strict";
import test from "node:test";

import type { AlertDefinition } from "../../../shared/alerts/AlertDefinition";
import { resolveAlertSettings } from "./resolveAlertSettings";

const definition: AlertDefinition = {
    id: "follow",
    title: "Follow",
    icon: "❤️",
    variables: [],
    settings: {
        id: "follow",
        title: "Follow",
        icon: "❤️",
        fields: [
            {
                key: "title",
                label: "Título",
                type: "text",
                placeholder: "💎 ¡Nuevo Follow!"
            },
            {
                key: "duration",
                label: "Duración",
                type: "number",
                placeholder: "5000"
            },
            {
                key: "enabled",
                label: "Activada",
                type: "boolean"
            }
        ]
    }
};

test("resolveAlertSettings uses stored values and falls back to placeholders", () => {
    const repository = {
        get(key: string) {
            const values: Record<string, string> = {
                "follow.title": "¡Nuevo follow!",
                "follow.enabled": "true"
            };

            return values[key] ?? null;
        }
    };

    const result = resolveAlertSettings(definition, repository);

    assert.equal(result.title, "¡Nuevo follow!");
    assert.equal(result.duration, "5000");
    assert.equal(result.enabled, "true");
});
