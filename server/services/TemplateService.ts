// server/services/TemplateService.ts
import ResolverRegistry from "@/server/alerts/resolvers/ResolverRegistry";
import type { Alert } from "@/shared/models/Alert";

export default class TemplateService {
    static build(alert: Alert) {
        const resolver = ResolverRegistry.get(alert.type);

        if (!resolver) {
            throw new Error(`Resolver no encontrado para ${alert.type}`);
        }

        return resolver.build(alert);
    }
}
