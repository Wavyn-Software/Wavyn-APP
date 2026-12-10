// server/http/api/ending/route.ts

import createSettingsRoute from "@/server/http/createSettingsRoute";

const route = createSettingsRoute("ending");

export const GET = route.GET;
export const PUT = route.PUT;
