import type StreamElementsEventType from "@/server/modules/streamelements/StreamElementsEventType";
import type { SettingsSection } from "@/shared/settings/SettingsSection";
import type { AlertVariable } from "./AlertVariable";
import type { AlertVariantRule } from "./AlertVariantRule";

export interface AlertDefinition {
    id: StreamElementsEventType;

    title: string;

    icon: string;

    variables: AlertVariable[];

    settings: SettingsSection;

    variantsRule?: AlertVariantRule;
}
