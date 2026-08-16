// shared/alerts/AlertRegistry.ts
import type { AlertDefinition } from "@/shared/alerts/AlertDefinition";
import { Platform } from "@/shared/platform/Platform";

import EmptyAlert from "./EmptyAlert";

import TwitchCheer from "./platform/twitch/Cheer";
import TwitchDonation from "./platform/twitch/Donation";
import TwitchFollow from "./platform/twitch/Follow";
import TwitchRaid from "./platform/twitch/Raid";
import TwitchSubscribe from "./platform/twitch/Subscribe";
import TwitchSubscribeGifted from "./platform/twitch/SubscribeGifted";
import TwitchSubscribePrime from "./platform/twitch/SubscribePrime";

import YouTubeFollow from "./platform/youtube/Follow";
import YouTubeSubscribe from "./platform/youtube/Subscribe";
import YouTubeSubscribeGifted from "./platform/youtube/SubscribeGifted";

const AlertRegistry: Record<Platform, AlertDefinition[]> = {
    [Platform.Twitch]: [
        TwitchFollow,
        TwitchSubscribe,
        TwitchSubscribeGifted,
        TwitchSubscribePrime,
        TwitchRaid,
        TwitchDonation,
        TwitchCheer
    ],

    [Platform.Kick]: [],

    [Platform.YouTube]: [YouTubeFollow, YouTubeSubscribe, YouTubeSubscribeGifted]
};

export function getAlerts(platform: Platform): AlertDefinition[] {
    return AlertRegistry[platform]?.length ? AlertRegistry[platform] : [EmptyAlert];
}

export default AlertRegistry;
