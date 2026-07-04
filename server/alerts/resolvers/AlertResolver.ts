import { Alert } from "@/shared/models/Alert";
import { AlertView } from "@/shared/models/AlertView";

export interface AlertResolver {
    readonly type: string;

    build(alert: Alert): AlertView;
}
