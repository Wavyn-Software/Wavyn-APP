// src/app/api/chat/settings/route.ts

import createSettingsRoute from "@/server/http/createSettingsRoute";

import { DEFAULT_CHAT_OVERLAY_SETTINGS } from "@/shared/models/ChatOverlaySettings";

import { SettingsKey } from "@/shared/settings/SettingsKey";

const route = createSettingsRoute(SettingsKey.CHAT_OVERLAY, DEFAULT_CHAT_OVERLAY_SETTINGS);

export const GET = route.GET;
export const PUT = route.PUT;
