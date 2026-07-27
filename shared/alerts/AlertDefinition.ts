import type { SettingsSection } from "@/shared/settings/SettingsSection";
import type { AlertVariable } from "./AlertVariable";

export interface AlertDefinition {
    id: string;

    title: string;

    icon: string;

    variables: AlertVariable[];

    settings: SettingsSection;
}
