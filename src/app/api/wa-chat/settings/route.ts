// src/app/api/wa-chat/settings/route.ts

import createSettingsRoute from "@/server/http/createSettingsRoute";

import { DEFAULT_WACHAT_OVERLAY_SETTINGS } from "@/shared/models/WaChatOverlaySettings";

import { SettingsKey } from "@/shared/settings/SettingsKey";

const route = createSettingsRoute(SettingsKey.WA_CHAT_OVERLAY, DEFAULT_WACHAT_OVERLAY_SETTINGS);

export const GET = route.GET;
export const PUT = route.PUT;
