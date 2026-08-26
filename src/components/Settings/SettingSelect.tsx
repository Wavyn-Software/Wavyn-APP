// src/components/Settings/SettingSelect.tsx

"use client";

import { useEffect, useRef, useState } from "react";

import { Check, ChevronDown } from "lucide-react";

interface SettingSelectProps {
    value: string;

    options: {
        value: string;

        label: string;

        tag?: string;

        description?: string;
    }[];

    disabled?: boolean;

    onChange(value: string): void;
}

export default function SettingSelect({
    value,

    options,

    disabled = false,

    onChange
}: Readonly<SettingSelectProps>) {
    const [open, setOpen] = useState(false);

    const containerRef = useRef<HTMLDivElement>(null);

    const selectedOption = options.find(option => option.value === value);

    useEffect(() => {
        function handlePointerDown(event: PointerEvent) {
            if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
                setOpen(false);
            }
        }

        document.addEventListener("pointerdown", handlePointerDown);

        return () => {
            document.removeEventListener("pointerdown", handlePointerDown);
        };
    }, []);

    function selectOption(optionValue: string) {
        onChange(optionValue);

        setOpen(false);
    }

    return (
        <div
            ref={containerRef}
            className={`form-select ${open ? "form-select--open" : ""} ${disabled ? "form-select--disabled" : ""}`}
        >
            <button
                type="button"
                className="form-select-trigger"
                aria-haspopup="listbox"
                aria-expanded={open}
                disabled={disabled}
                onClick={() => setOpen(current => !current)}
            >
                <span className="form-select-value">
                    <span>{selectedOption?.label ?? "Selecciona una opción..."}</span>

                    {selectedOption?.tag && <small>{selectedOption.tag}</small>}
                </span>

                <ChevronDown
                    size={15}
                    className="form-select-chevron"
                />
            </button>

            {open && (
                <div className="form-select-dropdown">
                    <div
                        className="form-select-options"
                        role="listbox"
                    >
                        {options.map(option => {
                            const selected = option.value === value;

                            return (
                                <button
                                    key={option.value}
                                    type="button"
                                    role="option"
                                    aria-selected={selected}
                                    className={`form-select-option ${selected ? "form-select-option--selected" : ""}`}
                                    onClick={() => selectOption(option.value)}
                                >
                                    <span className="form-select-option-content">
                                        <span className="form-select-option-header">
                                            <span className="form-select-option-label">{option.label}</span>

                                            {option.tag && <small className="form-select-option-tag">{option.tag}</small>}
                                        </span>

                                        {option.description && (
                                            <span className="form-select-option-description">{option.description}</span>
                                        )}
                                    </span>

                                    {selected && <Check size={14} />}
                                </button>
                            );
                        })}
                    </div>
                </div>
            )}
        </div>
    );
}
