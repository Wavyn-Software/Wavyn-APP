// src/components/Alerts/AlertImageStyleField.tsx

"use client";

import AlignmentBottons from "@/components/Panel/AlignmentBottons";

import type { AlertImageStyle } from "@/shared/models/AlertVisualSettings";

interface Props {
    value: AlertImageStyle;

    onChange(value: AlertImageStyle): void;
}

export default function AlertImageStyleField({ value, onChange }: Readonly<Props>) {
    return (
        <div className="alert-editor-group">
            <div className="alert-editor-group-header">
                <h3>Imagen</h3>

                <label className="alert-editor-switch">
                    <input
                        type="checkbox"
                        checked={value.visible}
                        onChange={event =>
                            onChange({
                                ...value,
                                visible: event.target.checked
                            })
                        }
                    />

                    <span className="alert-editor-switch__slider" />

                    <span>{value.visible ? "Visible" : "Oculto"}</span>
                </label>
            </div>

            <div className="alert-editor-image-options">
                <label className="alert-editor-field">
                    <span>Ancho máximo</span>

                    <div className="alert-editor-number">
                        <input
                            type="number"
                            min={1}
                            step={10}
                            value={value.maxWidth}
                            onChange={event =>
                                onChange({
                                    ...value,
                                    maxWidth: Number(event.target.value)
                                })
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
                            min={1}
                            step={10}
                            value={value.maxHeight}
                            onChange={event =>
                                onChange({
                                    ...value,
                                    maxHeight: Number(event.target.value)
                                })
                            }
                        />

                        <span>px</span>
                    </div>
                </label>

                <div className="alert-editor-field">
                    <span>Alineación</span>

                    <AlignmentBottons
                        value={value.align}
                        onChange={align =>
                            onChange({
                                ...value,
                                align
                            })
                        }
                    />
                </div>
            </div>
        </div>
    );
}
