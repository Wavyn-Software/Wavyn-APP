// shared/models/StreamElementsActivity.ts

export interface StreamElementsActivity {
    _id: string;

    channel: string;

    provider: "twitch" | "youtube" | "facebook";

    type: "follow" | "subscriber" | "cheer" | "raid" | "host" | "tip" | "redemption" | "merch";

    flagged: boolean;

    createdAt: string;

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
