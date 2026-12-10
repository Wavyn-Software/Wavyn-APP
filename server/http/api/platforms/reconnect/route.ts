// server/http/api/platforms/reconnect/route.ts

import { CommandType } from "@/server/commands/CommandType";
import platformCommandRoute from "@/server/http/platformCommandRoute";

/**
 * Botón de reconectar del dashboard: corta y vuelve a conectar StreamElements (recuperando las actividades perdidas) y los
 * eventos de la cuenta conectada (EventSub de Twitch, webhooks de Kick). Body: `{ platform? }` (sin plataforma, todas).
 */
export const POST = platformCommandRoute(CommandType.PlatformReconnect, "No se pudo reconectar.");
