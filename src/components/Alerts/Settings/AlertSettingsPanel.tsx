// src/components/Alerts/Settings/AlertSettingsPanel.tsx

import { t } from "@wavyn/core/i18n";
import { type ReactNode, useEffect, useMemo, useState } from "react";

import { AlertTriangle, LoaderCircle, Play, Square } from "lucide-react";

import TtsVoiceSelector from "@/components/Alerts/Settings/TtsVoiceSelector";
import { OpacityField, PanelField, PercentRange, SwitchField } from "@wavyn/core/components/Panel/Fields";
import { PanelGroup } from "@wavyn/core/components/Panel/PanelSection";

import TtsPreviewService, { type TtsPreviewState } from "@/services/TtsPreviewService";

import RewardAlerts from "@/components/Alerts/Settings/RewardAlerts";
import AlertSection from "@/components/Alerts/Settings/AlertSection";
import { EventsWithMessage } from "@/shared/alerts/StreamElementsEventType";

import { useToast } from "@wavyn/core/toast/ToastContext";
import useChannelRewards from "@/hooks/useChannelRewards";
import useTtsVoices from "@/hooks/useTtsVoices";
import type { AlertDefinition } from "@/shared/alerts/AlertDefinition";
import type { AlertVariantRule } from "@/shared/alerts/AlertVariantRule";
import { ALERT_THRESHOLD_MINIMUMS } from "@/shared/alerts/AlertThresholds";
import { getRewardVariant, isRewardAlertOn, REWARD_CONDITION } from "@/shared/models/AlertSettingsStorage";
import type { AlertSettingsVariant } from "@/shared/models/AlertSettingsVariant";
import type { TikTokVoice } from "@/shared/models/TtsVoice";
import type { Platform } from "@wavyn/core/shared/Platform";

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

    onCreateVariant(conditions?: AlertSettingsVariant["conditions"]): void;

    onDuplicateVariant(conditions?: AlertSettingsVariant["conditions"]): void;

    onRemoveVariant(): void;

    /** Puntos: si unas recompensas muestran alerta. */
    onRewardAlertsChange(rewardIds: readonly string[], on: boolean): void;
}

const VARIANT_FIELDS = new Set(["title", "subtitle", "image", "sound"]);

/** Icono del botón de probar la voz según el estado de la prueba. */
const PREVIEW_ICONS: Record<TtsPreviewState, ReactNode> = {
    loading: (
        <LoaderCircle
            size={14}
            className="panel-spin"
        />
    ),
    playing: <Square size={12} />,
    idle: <Play size={14} />
};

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
    onRewardAlertsChange,
    onSettingChange,
    onVariantChange
}: Readonly<Props>) {
    const alertKey = `streamelements.${platform}.${alert.id}`;

    const { voices, loading: voicesLoading } = useTtsVoices();

    const [ttsPreviewText, setTtsPreviewText] = useState(t("app.alertSettingsPanel.thisIsATestOfThe"));

    const [previewState, setPreviewState] = useState(TtsPreviewService.getState());

    const [previewSource, setPreviewSource] = useState<"global" | "selector" | null>(null);

    const [previewVoiceId, setPreviewVoiceId] = useState<TikTokVoice | undefined>(TtsPreviewService.getVoiceId());

    const { warning, error: errorToast } = useToast();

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
            await TtsPreviewService.play(text, voiceId, variant.tts?.volume);
        } catch (error) {
            console.error("[TTS] Error probando voz:", error);

            errorToast({
                title: t("app.alertSettingsPanel.couldntPlayTheVoice"),
                message: error instanceof Error ? error.message : t("app.alertSettingsPanel.theTTSRequestFailed")
            });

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

    const minimumThreshold = ALERT_THRESHOLD_MINIMUMS[alert.id] ?? 0;

    // Variantes por recompensa (puntos): las opciones del selector son las recompensas del canal.
    const loadsRewards = alert.variantsRule?.selector?.source === "rewards";
    const {
        rewards,
        loading: rewardsLoading,
        error: rewardsError,
        unavailable: rewardsUnavailable
    } = useChannelRewards(platform, loadsRewards);

    const variantsRule = useMemo<AlertVariantRule | undefined>(() => {
        const rule = alert.variantsRule;

        if (!rule?.selector || rule.selector.source !== "rewards") {
            return rule;
        }

        // Las recompensas sin variante ya usan la general: «todas» solo sale en las variantes de antes que la tienen
        const general = variants.some(
            current => current.id !== "default" && (current.conditions?.[REWARD_CONDITION] ?? "all") === "all"
        );
        const options = [
            ...(general || rewards.length === 0 ? rule.selector.options : []),
            ...rewards.map(reward => ({
                value: reward.id,
                label: t("app.rewards.withCost", { reward: reward.title, cost: reward.cost })
            }))
        ];

        // Variantes de recompensas que ya no están en el canal (borradas, o sin poder cargar la lista).
        for (const current of variants) {
            const value = current.conditions?.[rule.selector.field];

            if (value && !options.some(option => option.value === value)) {
                options.push({
                    value,
                    label: rewardsLoading
                        ? t("app.alertSettingsPanel.loadingReward")
                        : t("app.alertSettingsPanel.rewardThatNoLongerExists")
                });
            }
        }

        let description = rule.selector.description ?? "";

        if (rewardsLoading) description += ` ${t("app.rewards.loading")}`;
        // Canal sin puntos (no es afiliado ni partner): se avisa debajo de la tarjeta de variantes, no aquí.
        if (rewardsError && !rewardsUnavailable) description += ` ${t("app.rewards.loadFailed", { error: rewardsError })}`;

        return { ...rule, selector: { ...rule.selector, options, description: description.trim() } };
    }, [alert.variantsRule, rewards, rewardsLoading, rewardsError, rewardsUnavailable, variants]);

    const general = variants.find(current => current.id === "default") ?? variant;

    /** La recompensa de una variante de los puntos, o null si vale para todas. */
    const rewardOf = (current: AlertSettingsVariant) => {
        const reward = loadsRewards ? current.conditions?.[REWARD_CONDITION] : undefined;

        return reward && reward !== "all" ? reward : null;
    };

    /** Cada recompensa tiene una sola variante: la nueva es de la primera que no tenga. */
    const freeReward = rewards.find(reward => !getRewardVariant(variants, reward.id));
    const freeConditions = loadsRewards && freeReward ? { [REWARD_CONDITION]: freeReward.id } : undefined;

    const isVariantOn = (current: AlertSettingsVariant) => {
        const reward = rewardOf(current);

        return reward ? isRewardAlertOn(general, variants, reward) : current.enabled !== false;
    };

    return (
        <div className="alert-settings">
            <AlertSection
                section={alert.settings}
                variables={alert.variables ?? []}
                settings={mergedSettings}
                settingsPrefix={`streamelements.${platform}`}
                fieldNotices={{
                    // El canal no tiene puntos (Twitch: ni afiliado ni partner).
                    variants: rewardsUnavailable ? (
                        <p
                            className="alert-settings-notice alert-settings-notice--error"
                            role="status"
                        >
                            <AlertTriangle size={14} />
                            <span>{rewardsUnavailable}</span>
                        </p>
                    ) : loadsRewards && variant.id === "default" && rewards.length > 0 ? (
                        <RewardAlerts
                            rewards={rewards}
                            general={general}
                            variants={variants}
                            onChange={onRewardAlertsChange}
                            onCustomize={rewardId => {
                                const own = getRewardVariant(variants, rewardId);

                                if (own) onSelectedVariantChange(own.id);
                                else onCreateVariant({ [REWARD_CONDITION]: rewardId });
                            }}
                        />
                    ) : undefined
                }}
                fieldExtras={{
                    // Volumen del sonido de esta variante, dentro del campo "Sonido" (el del TTS, dentro del TTS).
                    sound: (
                        <PanelField
                            label={t("app.alertSettingsPanel.volume")}
                            className="setting-field-volume"
                            reset={{
                                value: variant.soundVolume ?? 1,
                                defaultValue: 1,
                                onReset: () => onVariantChange?.({ soundVolume: 1 })
                            }}
                        >
                            <PercentRange
                                label={t("app.alertSettingsPanel.soundVolume")}
                                value={variant.soundVolume ?? 1}
                                onChange={soundVolume => onVariantChange?.({ soundVolume })}
                            />
                        </PanelField>
                    )
                }}
                onChange={(key, value) => {
                    const field = key.split(".").pop()!;

                    if (VARIANT_FIELDS.has(field)) {
                        onVariantChange?.({
                            [field]: (field === "image" || field === "sound") && value === "" ? null : value
                        } as Partial<AlertSettingsVariant>);

                        return;
                    }

                    onSettingChange(key, value);
                }}
                variantField={
                    variantsRule
                        ? {
                              rule: variantsRule,
                              variants: variants.map(current => ({ ...current, enabled: isVariantOn(current) })),
                              selectedVariantId,
                              threshold: variant.threshold,
                              minimumThreshold,
                              condition: variantsRule.selector
                                  ? (variant.conditions?.[variantsRule.selector.field] ?? "all")
                                  : "all",
                              enabled: isVariantOn(variant),
                              onEnabledChange: enabled => {
                                  if (variant.id === "default") {
                                      return;
                                  }

                                  const reward = rewardOf(variant);

                                  if (reward) onRewardAlertsChange([reward], enabled);
                                  else onVariantChange?.({ enabled });
                              },
                              onVariantChange: onSelectedVariantChange,
                              onThresholdChange: value => {
                                  if (variant.id === "default") {
                                      return;
                                  }

                                  if (value <= minimumThreshold) {
                                      warning({
                                          title: t("app.alertSettingsPanel.invalidThreshold"),
                                          message: t("app.alertSettingsPanel.theValueMustBeGreaterThan", { minimumThreshold })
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
                                          title: t("app.alertSettingsPanel.invalidThreshold"),
                                          message: t("app.alertSettingsPanel.anotherVariantAlreadyHasThatThreshold")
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

                                  // Sin umbral (puntos), solo puede haber una variante por recompensa.
                                  const withoutThreshold = Boolean(alert.variantsRule?.withoutThreshold);

                                  const thresholdExists = variants.some(
                                      currentVariant =>
                                          currentVariant.id !== variant.id &&
                                          (withoutThreshold || currentVariant.threshold === variant.threshold) &&
                                          (currentVariant.conditions?.[selector.field] ?? "all") === value
                                  );

                                  if (thresholdExists) {
                                      warning({
                                          title: t("app.alertSettingsPanel.duplicateVariant"),
                                          message: withoutThreshold
                                              ? t("app.alertSettingsPanel.thereIsAlreadyAVariantFor", {
                                                    name: selector.label.toLowerCase()
                                                })
                                              : t("app.alertSettingsPanel.thereIsAlreadyAVariantFor2", {
                                                    name: selector.label.toLowerCase(),
                                                    threshold: alert.variantsRule?.label.toLowerCase() ?? ""
                                                })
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
                              canCreate: !loadsRewards || rewards.length === 0 || Boolean(freeReward),
                              onCreate: () => onCreateVariant(freeConditions),
                              onDuplicate: () => onDuplicateVariant(freeConditions),
                              onRemove: onRemoveVariant
                          }
                        : undefined
                }
            />

            {/* Todo lo del TTS junto: activarlo, elegir la voz y probarla. */}
            {EventsWithMessage.includes(alert.id) && (
                <PanelGroup
                    title={t("app.alertSettingsPanel.textToSpeechTTS")}
                    className="alert-settings-tts"
                >
                    <SwitchField
                        label={t("app.alertSettingsPanel.enableTTS")}
                        value={variant.tts?.enabled ?? false}
                        defaultValue={false}
                        onChange={enabled =>
                            onVariantChange?.({ tts: { ...variant.tts, enabled, voice: variant.tts?.voice ?? undefined } })
                        }
                    />

                    <PanelField
                        label={t("app.alertSettingsPanel.voice")}
                        reset={{
                            value: variant.tts?.voice ?? "",
                            defaultValue: "",
                            onReset: () =>
                                onVariantChange?.({
                                    tts: { ...variant.tts, enabled: variant.tts?.enabled ?? false, voice: undefined }
                                })
                        }}
                    >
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
                                        ...variant.tts,

                                        enabled: variant.tts?.enabled ?? false,

                                        voice
                                    }
                                });
                            }}
                            onPreview={voice => testTtsVoice(voice.id, "selector")}
                            onStopPreview={() => TtsPreviewService.stop()}
                        />
                    </PanelField>

                    <OpacityField
                        label={t("app.alertSettingsPanel.volume")}
                        value={variant.tts?.volume ?? 1}
                        defaultValue={1}
                        onChange={volume =>
                            onVariantChange?.({ tts: { ...variant.tts, enabled: variant.tts?.enabled ?? false, volume } })
                        }
                    />

                    <PanelField label={t("app.alertSettingsPanel.testText")}>
                        <div className="alert-settings-tts-test">
                            <input
                                className="panel-input panel-text"
                                type="text"
                                placeholder={t("app.alertSettingsPanel.writeATextToTestThe")}
                                value={ttsPreviewText}
                                onChange={event => setTtsPreviewText(event.target.value)}
                            />

                            <button
                                type="button"
                                className="panel-button panel-button--icon"
                                aria-label={t("app.alertSettingsPanel.testVoice")}
                                title={t("app.alertSettingsPanel.testVoice")}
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
                                {PREVIEW_ICONS[previewSource === "global" ? previewState : "idle"]}
                            </button>
                        </div>
                    </PanelField>
                </PanelGroup>
            )}
        </div>
    );
}
