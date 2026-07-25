import test from "node:test";
import assert from "node:assert/strict";

import { getSubscriptionSummary } from "./subscriptionUtils";

test("uses tier and prime labels for normal subscriptions", () => {
    const summary = getSubscriptionSummary({
        user: "Pepito",
        tier: "2",
        isPrime: false,
        isResub: false,
        months: 1
    });

    assert.equal(summary.tierLabel, "Tier 2");
    assert.equal(summary.modeLabel, "nueva");
});

test("uses prime label for prime subscriptions", () => {
    const summary = getSubscriptionSummary({
        user: "Ana",
        tier: "1",
        isPrime: true,
        isResub: false,
        months: 1
    });

    assert.equal(summary.tierLabel, "Prime");
});

test("includes gifted and resub context", () => {
    const summary = getSubscriptionSummary({
        user: "Juan",
        tier: "3",
        isPrime: false,
        isGifted: true,
        isResub: true,
        months: 6
    });

    assert.equal(summary.tierLabel, "Tier 3");
    assert.equal(summary.modeLabel, "regalada");
    assert.equal(summary.monthsLabel, "6 meses");
});
