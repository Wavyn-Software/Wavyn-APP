// server/http/api/event/route.ts

import createSettingsRoute from "@/server/http/createSettingsRoute";

const route = createSettingsRoute("event");

export const GET = route.GET;
export const PUT = route.PUT;
