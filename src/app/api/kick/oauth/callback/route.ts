// src/app/api/kick/oauth/callback/route.ts

import createWidgetOAuthCallback from "@/server/http/createWidgetOAuthCallback";

import { Platform } from "@/shared/platform/Platform";

const route = createWidgetOAuthCallback({ platform: Platform.Kick, label: "Kick", usesClientId: true });

export const GET = route.GET;
export const DELETE = route.DELETE;
