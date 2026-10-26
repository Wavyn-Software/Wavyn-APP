// server/core/events/EventBus.ts

import { EventBus } from "@/shared/core/events/EventBus";

/**
 * Bus de los mensajes que el servidor envía a los clientes.
 * Es una instancia independiente del bus interno compartido.
 */
export default new EventBus();
