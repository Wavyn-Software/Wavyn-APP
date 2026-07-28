// src/components/Alerts/AlertVisualEditor.tsx

"use client";

import { useEffect, useRef, useState } from "react";

import AlertPreviewPanel from "./AlertPreviewPanel";
import AlertTextStyleField from "./AlertTextStyleField";

import {
    type AlertVisualSettings,
    parseAlertVisualSettings,
    serializeAlertVisualSettings
} from "@/shared/models/AlertVisualSettings";
import AlertImageStyleField from "./AlertImageStyleField";

interface AlertVisualEditorProps {
    alertType: string;

    title: string;

    message: string;

    sound?: string | null;

    image?: string | null;

    initialVisualSettings?: string | null;

    onVisualSettingsChange?(value: string): void;
}

export default function AlertVisualEditor({
    alertType,
    title,
    message,
    sound = null,
    image = null,
    initialVisualSettings = null,
    onVisualSettingsChange
}: Readonly<AlertVisualEditorProps>) {
    const [visual, setVisual] = useState<AlertVisualSettings>(() => parseAlertVisualSettings(initialVisualSettings));

    const saveTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);

    const firstRender = useRef(true);

    useEffect(() => {
        if (firstRender.current) {
            firstRender.current = false;

            return;
        }

        const value = serializeAlertVisualSettings(visual);

        onVisualSettingsChange?.(value);

        if (saveTimeout.current) {
            clearTimeout(saveTimeout.current);
        }

        saveTimeout.current = setTimeout(() => {
            void fetch("/api/settings", {
                method: "PUT",

                headers: {
                    "Content-Type": "application/json"
                },

                body: JSON.stringify({
                    key: `${alertType}.visual`,

                    value
                })
            });
        }, 400);

        return () => {
            if (saveTimeout.current) {
                clearTimeout(saveTimeout.current);
            }
        };
    }, [alertType, visual, onVisualSettingsChange]);

    return (
        <div className="alert-editor">
            <AlertPreviewPanel
                alertType={alertType}
                title={title}
                message={message}
                sound={sound}
                image={image}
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
                                        setVisual(current => ({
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
                                        setVisual(current => ({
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
                        setVisual(current => ({
                            ...current,

                            imageStyle
                        }))
                    }
                />

                <AlertTextStyleField
                    title="Título"
                    value={visual.titleStyle}
                    onChange={titleStyle =>
                        setVisual(current => ({
                            ...current,

                            titleStyle
                        }))
                    }
                />

                <AlertTextStyleField
                    title="Mensaje"
                    value={visual.messageStyle}
                    onChange={messageStyle =>
                        setVisual(current => ({
                            ...current,

                            messageStyle
                        }))
                    }
                />
            </div>
        </div>
    );
}
