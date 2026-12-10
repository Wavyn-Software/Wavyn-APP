// server/http/api/lineal-chat/settings/route.ts

import createSettingsRoute from "@/server/http/createSettingsRoute";

const route = createSettingsRoute("lineal-chat");

export const GET = route.GET;
export const PUT = route.PUT;
