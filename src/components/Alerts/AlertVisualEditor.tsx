// src/components/Alerts/AlertVisualEditor.tsx

"use client";

import { useCallback, useEffect, useState } from "react";

import AlertPreviewPanel from "./AlertPreviewPanel";
import AlertTextStyleField from "./AlertTextStyleField";

import type { AlertVisualSettings } from "@/shared/models/AlertVisualSettings";
import AlertImageStyleField from "./AlertImageStyleField";

import type { AlertSettingsVariant } from "@/shared/models/AlertSettingsVariant";

interface AlertVisualEditorProps {
    alertType: string;

    variant: AlertSettingsVariant;

    onVisualSettingsChange?(visual: AlertVisualSettings): void;
}

export default function AlertVisualEditor({ alertType, variant, onVisualSettingsChange }: Readonly<AlertVisualEditorProps>) {
    const [visual, setVisual] = useState<AlertVisualSettings>(variant.visual);

    useEffect(() => {
        setVisual(variant.visual);
    }, [variant]);

    const updateVisual = useCallback(
        (updater: (current: AlertVisualSettings) => AlertVisualSettings) => {
            setVisual(current => {
                const next = updater(current);

                onVisualSettingsChange?.(next);

                return next;
            });
        },
        [onVisualSettingsChange]
    );

    return (
        <div className="alert-editor">
            <AlertPreviewPanel
                alertType={alertType}
                title={variant.title}
                message={variant.message}
                sound={variant.sound}
                image={variant.image}
                visual={visual}
            />

            <div className="alert-editor-controls">
                <div className="alert-editor-group">
                    <div className="alert-editor-group-header">
                        <h3>Dimensiones</h3>
                    </div>

                    <div className="alert-editor-row">
                        <label className="alert-editor-field">
                            <span>Ancho máximo</span>

                            <div className="alert-editor-number">
                                <input
                                    type="number"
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
                        </label>

                        <label className="alert-editor-field">
                            <span>Alto máximo</span>

                            <div className="alert-editor-number">
                                <input
                                    type="number"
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
                        </label>
                    </div>
                </div>

                <AlertImageStyleField
                    value={visual.imageStyle}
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
                    onChange={titleStyle =>
                        updateVisual(current => ({
                            ...current,

                            titleStyle
                        }))
                    }
                />

                <AlertTextStyleField
                    title="Mensaje"
                    value={visual.messageStyle}
                    onChange={messageStyle =>
                        updateVisual(current => ({
                            ...current,

                            messageStyle
                        }))
                    }
                />
            </div>
        </div>
    );
}
