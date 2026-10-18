// src/components/Alerts/AlertTextStyleField.tsx

"use client";

import FontSelector from "@/components/Fonts/FontSelector";
import AlignmentBottons from "@/components/Panel/AlignmentBottons";

import NumberInput from "@/components/Panel/NumberInput";
import ResetButton from "@/components/Panel/ResetButton";
import type { AlertTextStyle } from "@/shared/models/AlertVisualSettings";

interface Props {
    title: string;

    value: AlertTextStyle;

    defaultValue: AlertTextStyle;

    onChange(value: AlertTextStyle): void;
}

export default function AlertTextStyleField({ title, value, defaultValue, onChange }: Readonly<Props>) {
    return (
        <section className={`alert-style-field ${!value.visible ? "alert-style-field--hidden" : ""}`}>
            <div className="alert-editor-group">
                <div className="alert-editor-group-header">
                    <h3>{title}</h3>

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
                    <ResetButton value={value} defaultValue={defaultValue} onReset={() => onChange(defaultValue)} />
                    </div>
                </div>

                <div className="alert-editor-text-options">
                    <div className="alert-style-field__option alert-style-field__option--font">
                        <span>Tipografía</span>

                        <FontSelector
                            fontId={value.fontId}
                            fontFamily={value.fontFamily}
                            onChange={(fontId, fontFamily) =>
                                onChange({
                                    ...value,

                                    fontId,

                                    fontFamily
                                })
                            }
                        />
                    </div>

                    <label className="alert-style-field__option">
                        <span>Tamaño</span>

                        <div className="event-panel-number">
                            <NumberInput
                                min={8}
                                max={200}
                                step={1}
                                value={value.fontSize}
                                onChange={event =>
                                    onChange({
                                        ...value,

                                        fontSize: Number(event.target.value)
                                    })
                                }
                            />

                            <span>px</span>
                        </div>
                    </label>

                    <label className="alert-style-field__option">
                        <span>Peso</span>

                        <div className="event-panel-number">
                            <NumberInput
                                min={100}
                                max={900}
                                step={100}
                                value={value.fontWeight}
                                onChange={event =>
                                    onChange({
                                        ...value,

                                        fontWeight: Number(event.target.value)
                                    })
                                }
                            />
                        </div>
                    </label>

                    <label className="alert-style-field__option">
                        <span>Color</span>

                        <div className="event-panel-color">
                            <input
                                type="color"
                                value={value.color.toUpperCase()}
                                onChange={event =>
                                    onChange({
                                        ...value,

                                        color: event.target.value.toUpperCase()
                                    })
                                }
                            />

                            <code>{value.color}</code>
                        </div>
                    </label>

                    <div className="alert-style-field__option">
                        <span>Alineación</span>

                        <AlignmentBottons
                            isTextAlign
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
        </section>
    );
}
