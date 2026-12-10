// server/http/api/twitch/oauth/callback/route.ts

import createWidgetOAuthCallback from "@/server/http/createWidgetOAuthCallback";
import TwitchModerationService from "@/server/modules/twitch/services/TwitchModerationService";

import { Platform } from "@/shared/platform/Platform";

const route = createWidgetOAuthCallback({
    platform: Platform.Twitch,
    label: "Twitch",
    usesClientId: true,
    onConnected: () => TwitchModerationService.validateConnection(),
    onDisconnected: () => TwitchModerationService.invalidateUser()
});

export const GET = route.GET;
export const DELETE = route.DELETE;
