// server/http/api/youtube/oauth/callback/route.ts

import createWidgetOAuthCallback from "@/server/http/createWidgetOAuthCallback";

import { Platform } from "@/shared/platform/Platform";

const route = createWidgetOAuthCallback({ platform: Platform.YouTube, label: "YouTube" });

export const GET = route.GET;
export const DELETE = route.DELETE;
