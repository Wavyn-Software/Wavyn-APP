// shared/models/StreamElementsActivity.ts

import type { Platform } from "@wavyn/core/shared/Platform";

export interface StreamElementsActivity {
    _id: string;

    channel: string;

    provider: Platform;

    type:
        | "follow"
        | "subscriber"
        | "cheer"
        | "raid"
        | "host"
        | "tip"
        | "redemption"
        | "merch"
        | "communityGiftPurchase"
        | "superchat"
        | "sponsor";

    flagged: boolean;

    createdAt: string;

    isMock?: boolean;

    updatedAt: string;

    data: {
        username: string;

        displayName: string;

        providerId?: string;

        amount?: number;

        streak?: number;

        tier?: "1000" | "2000" | "3000" | "prime";

        currency?: string;

        message?: string;

        avatar?: string;

        quantity?: number;

        items?: unknown[];

        tipId?: string;
    };
}
