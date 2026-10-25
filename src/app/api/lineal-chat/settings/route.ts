// src/app/api/lineal-chat/settings/route.ts

import createSettingsRoute from "@/server/http/createSettingsRoute";

import { DEFAULT_LINEAL_CHAT_OVERLAY_SETTINGS } from "@/shared/models/LinealChatOverlaySettings";

import { SettingsKey } from "@/shared/settings/SettingsKey";

const route = createSettingsRoute(SettingsKey.LINEAL_CHAT_OVERLAY, DEFAULT_LINEAL_CHAT_OVERLAY_SETTINGS);

export const GET = route.GET;
export const PUT = route.PUT;
