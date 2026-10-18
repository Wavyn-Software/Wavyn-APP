// src/components/Alerts/AlertVisualEditor.tsx

"use client";

import { useCallback } from "react";

import AlertPreviewPanel from "./AlertPreviewPanel";
import AlertTextStyleField from "./AlertTextStyleField";

import type { AlertVisualSettings } from "@/shared/models/AlertVisualSettings";
import AlertImageStyleField from "./AlertImageStyleField";

import NumberInput from "@/components/Panel/NumberInput";
import ResetButton from "@/components/Panel/ResetButton";
import { DEFAULT_ALERT_VISUAL_SETTINGS } from "@/shared/models/AlertVisualSettings";
import type StreamElementsEventType from "@/server/modules/streamelements/StreamElementsEventType";
import { EventsWithMessage } from "@/server/modules/streamelements/StreamElementsEventType";
import type { AlertSettingsVariant } from "@/shared/models/AlertSettingsVariant";
import type { Platform } from "@/shared/platform/Platform";

interface AlertVisualEditorProps {
    alertType: StreamElementsEventType;

    variant: AlertSettingsVariant;

    platform: Platform;

    onVisualSettingsChange?(visual: AlertVisualSettings): void;
}

export default function AlertVisualEditor({ alertType, variant, platform, onVisualSettingsChange }: Readonly<AlertVisualEditorProps>) {
    const visual = variant.visual;

    const updateVisual = useCallback(
        (updater: (current: AlertVisualSettings) => AlertVisualSettings) => {
            const next = updater(visual);

            if (JSON.stringify(next) === JSON.stringify(visual)) {
                return;
            }

            onVisualSettingsChange?.(next);
        },
        [visual, onVisualSettingsChange]
    );

    return (
        <div className="alert-editor">
            <AlertPreviewPanel
                alertType={alertType}
                title={variant.title}
                subtitle={variant.subtitle}
                sound={variant.sound}
                image={variant.image}
                visual={visual}
                custom={variant.custom}
                platform={platform}
            />

            <div className="alert-editor-controls">
                <div className="alert-editor-group">
                    <div className="alert-editor-group-header">
                        <h3>Dimensiones</h3>
                    </div>

                    <div className="alert-editor-row">
                        <label className="alert-editor-field">
                            <span>Ancho máximo</span>

                            <div className="alert-editor-control-with-reset">
                              <div className="alert-editor-number">
                                <NumberInput
                                    min={100}
                                    step={10}
                                    value={visual.maxWidth}
                                    onChange={event =>
                                        updateVisual(current => ({
                                            ...current,

                                            maxWidth: Number(event.target.value)
                                        }))
                                    }
                                />

                                <span>px</span>
                              </div>
                              <ResetButton value={visual.maxWidth} defaultValue={DEFAULT_ALERT_VISUAL_SETTINGS.maxWidth} onReset={() => updateVisual(current => ({ ...current, maxWidth: DEFAULT_ALERT_VISUAL_SETTINGS.maxWidth }))} />
                            </div>
                        </label>

                        <label className="alert-editor-field">
                            <span>Alto máximo</span>

                            <div className="alert-editor-control-with-reset">
                              <div className="alert-editor-number">
                                <NumberInput
                                    min={100}
                                    step={10}
                                    value={visual.maxHeight}
                                    onChange={event =>
                                        updateVisual(current => ({
                                            ...current,

                                            maxHeight: Number(event.target.value)
                                        }))
                                    }
                                />

                                <span>px</span>
                              </div>
                              <ResetButton value={visual.maxHeight} defaultValue={DEFAULT_ALERT_VISUAL_SETTINGS.maxHeight} onReset={() => updateVisual(current => ({ ...current, maxHeight: DEFAULT_ALERT_VISUAL_SETTINGS.maxHeight }))} />
                            </div>
                        </label>
                    </div>
                </div>

                <AlertImageStyleField
                    value={visual.imageStyle}
                    defaultValue={DEFAULT_ALERT_VISUAL_SETTINGS.imageStyle}
                    onChange={imageStyle =>
                        updateVisual(current => ({
                            ...current,
                            imageStyle
                        }))
                    }
                />

                <AlertTextStyleField
                    title="Título"
                    value={visual.titleStyle}
                    defaultValue={DEFAULT_ALERT_VISUAL_SETTINGS.titleStyle}
                    onChange={titleStyle =>
                        updateVisual(current => ({
                            ...current,

                            titleStyle
                        }))
                    }
                />

                <AlertTextStyleField
                    title="Subtítulo"
                    value={visual.subtitleStyle}
                    defaultValue={DEFAULT_ALERT_VISUAL_SETTINGS.subtitleStyle}
                    onChange={subtitleStyle =>
                        updateVisual(current => ({
                            ...current,

                            subtitleStyle
                        }))
                    }
                />

                {EventsWithMessage.includes(alertType) && (
                    <AlertTextStyleField
                        title="Mensaje"
                        value={visual.messageStyle}
                        defaultValue={DEFAULT_ALERT_VISUAL_SETTINGS.messageStyle}
                        onChange={messageStyle =>
                            updateVisual(current => ({
                                ...current,

                                messageStyle
                            }))
                        }
                    />
                )}
            </div>
        </div>
    );
}
