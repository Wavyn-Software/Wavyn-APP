import { SettingsSection } from "@/shared/settings/SettingsSection";
import { AlertVariable } from "./AlertVariable";

export interface AlertDefinition {
    id: string;

    title: string;

    icon: string;

    variables: AlertVariable[];

    settings: SettingsSection;
}
