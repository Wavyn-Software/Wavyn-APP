// src/components/Alerts/AlertSettingsPanel.tsx

"use client";

import { useEffect, useState } from "react";

import { LoaderCircle, Play, Square } from "lucide-react";

import TtsVoiceSelector from "@/components/Alerts/TtsVoiceSelector";
import ResetButton from "@/components/Panel/ResetButton";

import TtsPreviewService from "@/services/TtsPreviewService";

import AlertSection from "@/components/Alerts/AlertSection";
import { EventsWithMessage } from "@/server/modules/streamelements/StreamElementsEventType";
import type { SettingsSection } from "@/shared/settings/SettingsSection";

import { useToast } from "@/contexts/ToastContext";
import useTtsVoices from "@/hooks/useTtsVoices";
import type { AlertDefinition } from "@/shared/alerts/AlertDefinition";
import { ALERT_THRESHOLD_MINIMUMS } from "@/shared/alerts/AlertThresholds";
import type { AlertSettingsVariant } from "@/shared/models/AlertSettingsVariant";
import type { TikTokVoice } from "@/shared/models/TtsVoice";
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

    const [ttsPreviewText, setTtsPreviewText] = useState("Esta es una prueba de la voz seleccionada.");

    const [previewState, setPreviewState] = useState(TtsPreviewService.getState());

    const [previewSource, setPreviewSource] = useState<"global" | "selector" | null>(null);

    const [previewVoiceId, setPreviewVoiceId] = useState<TikTokVoice | undefined>(TtsPreviewService.getVoiceId());

    const { warning } = useToast();

    useEffect(() => {
        return TtsPreviewService.subscribe((state, voiceId) => {
            setPreviewState(state);

            if (voiceId) {
                setPreviewVoiceId(voiceId);
            }

            if (state === "idle") {
                setPreviewSource(null);
            }
        });
    }, []);

    async function testTtsVoice(voiceId: TikTokVoice, source: "global" | "selector") {
        const text = ttsPreviewText.trim();

        if (!text) {
            return;
        }

        const isCurrentPreview = previewSource === source && previewVoiceId === voiceId;

        if (isCurrentPreview && previewState === "playing") {
            TtsPreviewService.stop();

            return;
        }

        if (isCurrentPreview && previewState === "loading") {
            return;
        }

        setPreviewSource(source);
        setPreviewVoiceId(voiceId);

        try {
            await TtsPreviewService.play(text, voiceId);
        } catch (error) {
            console.error("[TTS] Error probando voz:", error);

            if (previewSource === source && previewVoiceId === voiceId) {
                setPreviewSource(null);
                setPreviewState("idle");
            }
        }
    }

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
                  }
              ]
          }
        : alert.settings;

    const minimumThreshold = ALERT_THRESHOLD_MINIMUMS[alert.id] ?? 0;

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
                              minimumThreshold,
                              condition: alert.variantsRule.selector
                                  ? (variant.conditions?.[alert.variantsRule.selector.field] ?? "all")
                                  : "all",
                              onVariantChange: onSelectedVariantChange,
                              onThresholdChange: value => {
                                  if (variant.id === "default") {
                                      return;
                                  }

                                  if (value <= minimumThreshold) {
                                      warning({
                                          title: "Threshold no válido",
                                          message: `El valor permitido tiene que ser mayor que ${minimumThreshold}.`
                                      });
                                      return;
                                  }

                                  if (value === variant.threshold) {
                                      return;
                                  }

                                  const thresholdExists = variants.some(
                                      currentVariant =>
                                          currentVariant.id !== variant.id &&
                                          currentVariant.threshold === value &&
                                          (alert.variantsRule?.selector
                                              ? (currentVariant.conditions?.[alert.variantsRule.selector.field] ?? "all") ===
                                                (variant.conditions?.[alert.variantsRule.selector.field] ?? "all")
                                              : true)
                                  );

                                  if (thresholdExists) {
                                      warning({
                                          title: "Threshold no válido",
                                          message: "Ya existe otra variante con ese threshold."
                                      });
                                      return;
                                  }

                                  onVariantChange?.({
                                      threshold: value
                                  });
                              },
                              onConditionChange: value => {
                                  const selector = alert.variantsRule?.selector;

                                  if (!selector || variant.id === "default") {
                                      return;
                                  }

                                  const thresholdExists = variants.some(
                                      currentVariant =>
                                          currentVariant.id !== variant.id &&
                                          currentVariant.threshold === variant.threshold &&
                                          (currentVariant.conditions?.[selector.field] ?? "all") === value
                                  );

                                  if (thresholdExists) {
                                      warning({
                                          title: "Variante duplicada",
                                          message: "Ya existe una variante para ese tier y ese número de meses."
                                      });
                                      return;
                                  }

                                  onVariantChange?.({
                                      conditions: {
                                          ...variant.conditions,
                                          [selector.field]: value
                                      }
                                  });
                              },
                              onCreate: onCreateVariant,
                              onDuplicate: onDuplicateVariant,
                              onRemove: onRemoveVariant
                          }
                        : undefined
                }
            />

            {EventsWithMessage.includes(alert.id) && (
                <div className="alert-settings-tts">
                    <div className="alert-settings-tts-field">
                        <label>Texto de prueba</label>

                        <div className="alert-settings-tts-test">
                            <input
                                type="text"
                                placeholder="Escribe un texto para probar las voces..."
                                value={ttsPreviewText}
                                onChange={event => setTtsPreviewText(event.target.value)}
                            />

                            <button
                                type="button"
                                className="alert-settings-tts-test-button"
                                disabled={
                                    !variant.tts?.voice ||
                                    !ttsPreviewText.trim() ||
                                    (previewSource === "global" && previewState === "loading")
                                }
                                onClick={() => {
                                    if (variant.tts?.voice) {
                                        void testTtsVoice(variant.tts.voice, "global");
                                    }
                                }}
                            >
                                {previewSource === "global" && previewState === "loading" ? (
                                    <LoaderCircle
                                        size={14}
                                        className="alert-settings-tts-test-button-loader"
                                    />
                                ) : previewSource === "global" && previewState === "playing" ? (
                                    <Square size={12} />
                                ) : (
                                    <Play size={14} />
                                )}
                            </button>
                        </div>
                    </div>

                    <div className="alert-settings-tts-field">
                        <label>Voz</label>

                        <div className="setting-field-control-with-reset">
                        <TtsVoiceSelector
                            voices={voices}
                            value={variant.tts?.voice ?? ""}
                            testText={ttsPreviewText}
                            loading={voicesLoading}
                            previewState={previewState}
                            previewVoiceId={previewVoiceId}
                            onChange={voice => {
                                onVariantChange?.({
                                    tts: {
                                        enabled: variant.tts?.enabled ?? false,

                                        voice
                                    }
                                });
                            }}
                            onPreview={voice => testTtsVoice(voice.id, "selector")}
                            onStopPreview={() => TtsPreviewService.stop()}
                        />
                        <ResetButton
                            value={variant.tts?.voice ?? ""}
                            defaultValue=""
                            onReset={() => onVariantChange?.({ tts: { enabled: variant.tts?.enabled ?? false, voice: undefined } })}
                        />
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
