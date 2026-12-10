// server/http/api/multi-chat/settings/route.ts

import createSettingsRoute from "@/server/http/createSettingsRoute";

const route = createSettingsRoute("multi-chat");

export const GET = route.GET;
export const PUT = route.PUT;
