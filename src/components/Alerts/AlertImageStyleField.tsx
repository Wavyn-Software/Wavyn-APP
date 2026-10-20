// src/components/Alerts/AlertImageStyleField.tsx

"use client";

import AlignmentBottons from "@/components/Panel/AlignmentBottons";

import NumberInput from "@/components/Panel/NumberInput";
import ResetButton from "@/components/Panel/ResetButton";
import type { AlertImageStyle } from "@/shared/models/AlertVisualSettings";

interface Props {
    value: AlertImageStyle;

    defaultValue: AlertImageStyle;

    onChange(value: AlertImageStyle): void;
}

export default function AlertImageStyleField({ value, defaultValue, onChange }: Readonly<Props>) {
    return (
        <div className="alert-editor-group">
            <div className="alert-editor-group-header">
                <h3>Imagen</h3>

                <div className="alert-editor-group-header-actions">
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
                <ResetButton value={value.visible} defaultValue={defaultValue.visible} onReset={() => onChange({ ...value, visible: defaultValue.visible })} />
                </div>
            </div>

            <div className="alert-editor-image-options">
                <label className="alert-editor-field">
                    <span>Ancho máximo</span>

                    <div className="alert-editor-control-with-reset">
                    <div className="alert-editor-number">
                        <NumberInput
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
                    <ResetButton value={value.maxWidth} defaultValue={defaultValue.maxWidth} onReset={() => onChange({ ...value, maxWidth: defaultValue.maxWidth })} />
                    </div>
                </label>

                <label className="alert-editor-field">
                    <span>Alto máximo</span>

                    <div className="alert-editor-control-with-reset">
                    <div className="alert-editor-number">
                        <NumberInput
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
                    <ResetButton value={value.maxHeight} defaultValue={defaultValue.maxHeight} onReset={() => onChange({ ...value, maxHeight: defaultValue.maxHeight })} />
                    </div>
                </label>

                <div className="alert-editor-field">
                    <span>Alineación</span>

                    <div className="alert-editor-control-with-reset">
                    <AlignmentBottons
                        value={value.align}
                        onChange={align =>
                            onChange({
                                ...value,
                                align
                            })
                        }
                    />
                    <ResetButton value={value.align} defaultValue={defaultValue.align} onReset={() => onChange({ ...value, align: defaultValue.align })} />
                    </div>
                </div>
            </div>
        </div>
    );
}
