// src/app/api/starting-soon/route.ts

import createSettingsRoute from "@/server/http/createSettingsRoute";

import { DEFAULT_CUSTOM_CODE_OVERLAY_SETTINGS } from "@/shared/models/CustomCodeOverlaySettings";

import { SettingsKey } from "@/shared/settings/SettingsKey";

const route = createSettingsRoute(SettingsKey.STARTING_SOON_OVERLAY, DEFAULT_CUSTOM_CODE_OVERLAY_SETTINGS);

export const GET = route.GET;
export const PUT = route.PUT;
