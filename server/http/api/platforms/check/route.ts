// server/http/api/platforms/check/route.ts

import { CommandType } from "@/server/commands/CommandType";
import platformCommandRoute from "@/server/http/platformCommandRoute";

/**
 * Botón de actualizar el estado del dashboard: comprueba las conexiones sin cortar las que funcionan (token, suscripciones,
 * backend) y arranca solo las que estén paradas. Body: `{ platform? }` (sin plataforma, todas).
 */
export const POST = platformCommandRoute(CommandType.PlatformCheck, "No se pudo actualizar el estado.");
