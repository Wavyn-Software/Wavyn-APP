// server/http/api/starting-soon/route.ts

import createSettingsRoute from "@/server/http/createSettingsRoute";

const route = createSettingsRoute("starting-soon");

export const GET = route.GET;
export const PUT = route.PUT;
