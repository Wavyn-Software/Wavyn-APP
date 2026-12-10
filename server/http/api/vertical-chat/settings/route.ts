// server/http/api/vertical-chat/settings/route.ts

import createSettingsRoute from "@/server/http/createSettingsRoute";

const route = createSettingsRoute("vertical-chat");

export const GET = route.GET;
export const PUT = route.PUT;
