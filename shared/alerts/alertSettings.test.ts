import test from "node:test";
import assert from "node:assert/strict";

import { getAlertSettingsKey } from "./alertSettings.ts";

test("maps alert ids to settings keys", () => {
    assert.equal(getAlertSettingsKey("follow"), "follow");
    assert.equal(getAlertSettingsKey("subscribe-gifted"), "subscribe-gifted");
});
