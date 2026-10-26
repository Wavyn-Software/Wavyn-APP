// server/modules/alerts/resolvers/AlertResolver.ts
import type { Alert } from "@/shared/models/Alert";
import type { AlertView } from "@/shared/models/AlertView";

export interface AlertResolver {
    readonly type: string;

    build(alert: Alert): AlertView;
}
