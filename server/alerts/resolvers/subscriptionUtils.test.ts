import assert from "node:assert/strict";
import test from "node:test";

import { getSubscriptionSummary } from "./subscriptionUtils";

test("uses tier and prime labels for normal subscriptions", () => {
    const summary = getSubscriptionSummary({
        user: "Pepito",
        tier: "2",
        months: 1
    });

    assert.equal(summary.tierLabel, "Tier 2");
});

test("uses prime label for prime subscriptions", () => {
    const summary = getSubscriptionSummary({
        user: "Ana",
        tier: "1",
        months: 1
    });

    assert.equal(summary.tierLabel, "Prime");
});

test("includes gifted and resub context", () => {
    const summary = getSubscriptionSummary({
        user: "Juan",
        tier: "3",
        months: 6
    });

    assert.equal(summary.tierLabel, "Tier 3");
    assert.equal(summary.monthsLabel, "6 meses");
});
