import type AssetType from "@/shared/models/AssetType";

export type SettingFieldType = "text" | "textarea" | "number" | "boolean" | AssetType;

export interface SettingFieldDefinition {
    label: string;

    description?: string;

    placeholder?: string;

    type: SettingFieldType;

    disabled?: boolean;
}
