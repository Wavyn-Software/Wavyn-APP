// server/http/api/be-right-back/route.ts

import createSettingsRoute from "@/server/http/createSettingsRoute";

const route = createSettingsRoute("be-right-back");

export const GET = route.GET;
export const PUT = route.PUT;
