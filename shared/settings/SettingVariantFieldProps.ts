// shared/settings/SettingVariantFieldProps.ts

import type { AlertVariantRule } from "@/shared/alerts/AlertVariantRule";
import type { AlertSettingsVariant } from "@/shared/models/AlertSettingsVariant";

export interface SettingVariantFieldProps {
    rule: AlertVariantRule;

    variants: AlertSettingsVariant[];

    selectedVariantId: string;

    threshold: number;

    minimumThreshold: number;

    condition: string;

    onVariantChange(id: string): void;

    onThresholdChange(value: number): void;

    onConditionChange(value: string): void;

    onCreate(): void;

    onDuplicate(): void;

    onRemove(): void;
}
