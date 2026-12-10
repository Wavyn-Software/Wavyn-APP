// server/http/api/wa-chat/settings/route.ts

import createSettingsRoute from "@/server/http/createSettingsRoute";

const route = createSettingsRoute("wa-chat");

export const GET = route.GET;
export const PUT = route.PUT;
