// shared/alerts/AlertRegistry.ts
import type { AlertDefinition } from "@/shared/alerts/AlertDefinition";
import { Platform } from "@/shared/platform/Platform";

import EmptyAlert from "./EmptyAlert";

import TwitchCheer from "./platform/twitch/Cheer";
import TwitchFollow from "./platform/twitch/Follow";
import TwitchRaid from "./platform/twitch/Raid";
import TwitchSubscribe from "./platform/twitch/Subscribe";
import TwitchSubscribeGifted from "./platform/twitch/SubscribeGifted";
import TwitchSubscribePrime from "./platform/twitch/SubscribePrime";
import TwitchTip from "./platform/twitch/Tip";

import KickFollow from "./platform/kick/Follow";
import KickSubscribe from "./platform/kick/Subscribe";
import KickSubscribeGifted from "./platform/kick/SubscribeGifted";
import KickTip from "./platform/kick/Tip";

import YouTubeFollow from "./platform/youtube/Follow";
import YouTubeSubscribe from "./platform/youtube/Subscribe";
import YouTubeSubscribeGifted from "./platform/youtube/SubscribeGifted";
import YouTubeTip from "./platform/youtube/Tip";

const AlertRegistry: Record<Platform, AlertDefinition[]> = {
    [Platform.Twitch]: [
        TwitchFollow,
        TwitchSubscribe,
        TwitchSubscribeGifted,
        TwitchSubscribePrime,
        TwitchRaid,
        TwitchTip,
        TwitchCheer
    ],

    [Platform.Kick]: [KickFollow, KickSubscribe, KickSubscribeGifted, KickTip],

    [Platform.YouTube]: [YouTubeFollow, YouTubeSubscribe, YouTubeSubscribeGifted, YouTubeTip]
};

export function getAlerts(platform: Platform): AlertDefinition[] {
    return AlertRegistry[platform]?.length ? AlertRegistry[platform] : [EmptyAlert];
}

export default AlertRegistry;
