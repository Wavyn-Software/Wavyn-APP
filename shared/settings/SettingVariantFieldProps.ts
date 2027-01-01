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

    /** La variante seleccionada muestra alerta (AlertSettingsVariant.enabled). */
    enabled: boolean;

    onVariantChange(id: string): void;

    onThresholdChange(value: number): void;

    onConditionChange(value: string): void;

    onEnabledChange(enabled: boolean): void;

    /** False: cada recompensa ya tiene su variante. */
    canCreate: boolean;

    onCreate(): void;

    onDuplicate(): void;

    onRemove(): void;
}
