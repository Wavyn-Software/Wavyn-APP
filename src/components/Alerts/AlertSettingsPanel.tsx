// src/components/Alerts/AlertSettingsPanel.tsx

"use client";

import AlertSection from "@/components/Alerts/AlertSection";
import { EventsWithMessage } from "@/server/modules/streamelements/StreamElementsEventType";
import type { SettingsSection } from "@/shared/settings/SettingsSection";

import useTtsVoices from "@/hooks/useTtsVoices";
import type { TikTokVoice } from "@/server/modules/tts/services/TtsService";
import type { AlertDefinition } from "@/shared/alerts/AlertDefinition";
import type { AlertSettingsVariant } from "@/shared/models/AlertSettingsVariant";
import type { Platform } from "@/shared/platform/Platform";

interface Props {
    platform: Platform;

    alert: AlertDefinition;

    settings: Record<string, string>;

    variant: AlertSettingsVariant;

    variants: AlertSettingsVariant[];

    selectedVariantId: string;

    onSettingChange(key: string, value: string): void;

    onVariantChange?(changes: Partial<AlertSettingsVariant>): void;

    onSelectedVariantChange(id: string): void;

    onCreateVariant(): void;

    onDuplicateVariant(): void;

    onRemoveVariant(): void;
}

const VARIANT_FIELDS = new Set(["title", "subtitle", "image", "sound"]);

export default function AlertSettingsPanel({
    platform,
    alert,
    settings,
    variant,
    variants,
    selectedVariantId,
    onSelectedVariantChange,
    onCreateVariant,
    onDuplicateVariant,
    onRemoveVariant,
    onSettingChange,
    onVariantChange
}: Readonly<Props>) {
    const alertKey = `streamelements.${platform}.${alert.id}`;

    const { voices, loading: voicesLoading } = useTtsVoices();

    const mergedSettings: Record<string, string | undefined> = {
        ...settings,

        [`${alertKey}.title`]: variant.title,

        [`${alertKey}.subtitle`]: variant.subtitle,

        [`${alertKey}.image`]: variant.image ?? "",

        [`${alertKey}.sound`]: variant.sound ?? ""
    };

    if (EventsWithMessage.includes(alert.id)) {
        mergedSettings[`${alertKey}.tts.enabled`] = variant.tts?.enabled ? "true" : "false";

        mergedSettings[`${alertKey}.tts.voice`] = variant.tts?.voice ?? undefined;
    }

    const section: SettingsSection = EventsWithMessage.includes(alert.id)
        ? {
              ...alert.settings,

              fields: [
                  ...alert.settings.fields,

                  {
                      key: "tts.enabled",
                      label: "Activar TTS",
                      type: "boolean"
                  },

                  {
                      key: "tts.voice",
                      label: "Voz",
                      type: "select",
                      options: [
                          {
                              value: "",
                              label: voicesLoading ? "Cargando voces..." : "Selecciona una voz..."
                          },

                          ...voices.map(voice => ({
                              value: voice.id,
                              label: `${voice.name} (${voice.language})`
                          }))
                      ],

                      disabled: voicesLoading
                  }
              ]
          }
        : alert.settings;

    return (
        <div className="alert-settings">
            <AlertSection
                section={section}
                variables={alert.variables ?? []}
                settings={mergedSettings}
                settingsPrefix={`streamelements.${platform}`}
                onChange={(key, value) => {
                    const field = key.split(".").pop()!;

                    if (key.startsWith(`${alertKey}.tts.`)) {
                        const ttsField = field as "enabled" | "voice";

                        onVariantChange?.({
                            tts: {
                                enabled: ttsField === "enabled" ? value === "true" : (variant.tts?.enabled ?? false),

                                voice:
                                    ttsField === "voice" ? (value as TikTokVoice | undefined) : (variant.tts?.voice ?? undefined)
                            }
                        });

                        return;
                    }

                    if (VARIANT_FIELDS.has(field)) {
                        onVariantChange?.({
                            [field]: (field === "image" || field === "sound") && value === "" ? null : value
                        } as Partial<AlertSettingsVariant>);

                        return;
                    }

                    onSettingChange(key, value);
                }}
                variantField={
                    alert.variantsRule
                        ? {
                              rule: alert.variantsRule,

                              variants,
                              selectedVariantId,
                              threshold: variant.threshold,

                              onVariantChange: onSelectedVariantChange,

                              onThresholdChange: value =>
                                  onVariantChange?.({
                                      threshold: value
                                  }),

                              onCreate: onCreateVariant,
                              onDuplicate: onDuplicateVariant,
                              onRemove: onRemoveVariant
                          }
                        : undefined
                }
            />
        </div>
    );
}
