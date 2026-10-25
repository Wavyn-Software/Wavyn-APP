// src/app/api/event/route.ts

import createSettingsRoute from "@/server/http/createSettingsRoute";

import { DEFAULT_EVENT_OVERLAY_SETTINGS } from "@/shared/models/EventOverlaySettings";

import { SettingsKey } from "@/shared/settings/SettingsKey";

const route = createSettingsRoute(SettingsKey.EVENT_OVERLAY, DEFAULT_EVENT_OVERLAY_SETTINGS);

export const GET = route.GET;
export const PUT = route.PUT;
