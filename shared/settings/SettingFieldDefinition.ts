// shared/settings/SettingFieldDefinition.ts

import type { SelectOption } from "@wavyn/core/components/ui/Select";
import type AssetType from "@/shared/models/AssetType";

export type SettingFieldType = "text" | "textarea" | "number" | "boolean" | "select" | "variants" | AssetType;

export interface SettingSelectOption {
    value: string;

    label: string;

    icon?: SelectOption["icon"];
}

export interface SettingFieldDefinition {
    label: string;

    description?: string;

    placeholder?: string;

    type: SettingFieldType;

    disabled?: boolean;

    options?: SettingSelectOption[];

    min?: number;

    max?: number;

    step?: number;
}
