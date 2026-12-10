// server/http/api/chat/settings/route.ts

import createSettingsRoute from "@/server/http/createSettingsRoute";

const route = createSettingsRoute("chat");

export const GET = route.GET;
export const PUT = route.PUT;
