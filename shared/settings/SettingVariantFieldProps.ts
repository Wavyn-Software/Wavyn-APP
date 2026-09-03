// shared/settings/SettingVariantFieldProps.ts

import type { AlertVariantRule } from "@/shared/alerts/AlertVariantRule";
import type { AlertSettingsVariant } from "@/shared/models/AlertSettingsVariant";

export interface SettingVariantFieldProps {
    rule: AlertVariantRule;

    variants: AlertSettingsVariant[];

    selectedVariantId: string;

    threshold: number;

    minimumThreshold: number;

    onVariantChange(id: string): void;

    onThresholdChange(value: number): void;

    onCreate(): void;

    onDuplicate(): void;

    onRemove(): void;
}
