// src/app/api/vertical-chat/settings/route.ts

import createSettingsRoute from "@/server/http/createSettingsRoute";

import { DEFAULT_VERTICAL_CHAT_OVERLAY_SETTINGS } from "@/shared/models/VerticalChatOverlaySettings";

import { SettingsKey } from "@/shared/settings/SettingsKey";

const route = createSettingsRoute(SettingsKey.VERTICAL_CHAT_OVERLAY, DEFAULT_VERTICAL_CHAT_OVERLAY_SETTINGS);

export const GET = route.GET;
export const PUT = route.PUT;
