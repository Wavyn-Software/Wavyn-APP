// src/components/Alerts/VisualEditor/AlertVisualEditor.tsx

import { useCallback } from "react";

import { t } from "@wavyn/core/i18n";
import AlertPreviewPanel from "@/components/Alerts/VisualEditor/AlertPreviewPanel";
import AlertTextStyleField from "@/components/Alerts/VisualEditor/AlertTextStyleField";

import type { AlertVisualSettings } from "@/shared/models/AlertVisualSettings";
import AlertImageStyleField from "@/components/Alerts/VisualEditor/AlertImageStyleField";

import { NumberField } from "@wavyn/core/components/Panel/Fields";
import PanelSection from "@wavyn/core/components/Panel/PanelSection";
import { DEFAULT_ALERT_VISUAL_SETTINGS } from "@/shared/models/AlertVisualSettings";
import type StreamElementsEventType from "@/shared/alerts/StreamElementsEventType";
import { EventsWithMessage } from "@/shared/alerts/StreamElementsEventType";
import type { AlertSettingsVariant } from "@/shared/models/AlertSettingsVariant";
import type { Platform } from "@wavyn/core/shared/Platform";

interface AlertVisualEditorProps {
    alertType: StreamElementsEventType;

    variant: AlertSettingsVariant;

    platform: Platform;

    onVisualSettingsChange?(visual: AlertVisualSettings): void;
}

export default function AlertVisualEditor({
    alertType,
    variant,
    platform,
    onVisualSettingsChange
}: Readonly<AlertVisualEditorProps>) {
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
                <PanelSection title={t("app.alertVisualEditor.dimensions")}>
                    <div className="panel-grid panel-grid--2">
                        <NumberField
                            label={t("app.alertImageStyleField.maximumWidth")}
                            unit="px"
                            min={100}
                            step={10}
                            value={visual.maxWidth}
                            defaultValue={DEFAULT_ALERT_VISUAL_SETTINGS.maxWidth}
                            onChange={maxWidth => updateVisual(current => ({ ...current, maxWidth }))}
                        />

                        <NumberField
                            label={t("app.alertImageStyleField.maximumHeight")}
                            unit="px"
                            min={100}
                            step={10}
                            value={visual.maxHeight}
                            defaultValue={DEFAULT_ALERT_VISUAL_SETTINGS.maxHeight}
                            onChange={maxHeight => updateVisual(current => ({ ...current, maxHeight }))}
                        />
                    </div>
                </PanelSection>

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
                    title={t("streamInfoSection.title")}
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
                    title={t("app.createAlertDefinition.subtitle")}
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
                        title={t("moderationModals.message")}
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
