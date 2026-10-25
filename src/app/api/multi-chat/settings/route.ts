// src/app/api/multi-chat/settings/route.ts

import createSettingsRoute from "@/server/http/createSettingsRoute";

import { DEFAULT_MULTI_CHAT_OVERLAY_SETTINGS } from "@/shared/models/MultiChatSettings";

import { SettingsKey } from "@/shared/settings/SettingsKey";

const route = createSettingsRoute(SettingsKey.MULTI_CHAT_OVERLAY, DEFAULT_MULTI_CHAT_OVERLAY_SETTINGS);

export const GET = route.GET;
export const PUT = route.PUT;
