import type { AlertSetting } from "./AlertSetting";

export interface SettingsSection {
    id: string;

    title: string;

    icon?: string;

    fields: AlertSetting[];
}
