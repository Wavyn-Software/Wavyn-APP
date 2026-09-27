"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { createPortal } from "react-dom";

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

interface DropdownPosition {
    top: number;
    left: number;
    width: number;
}

export default function SettingSelect({ value, options, disabled = false, onChange }: Readonly<SettingSelectProps>) {
    const [open, setOpen] = useState(false);

    const [dropdownPosition, setDropdownPosition] = useState<DropdownPosition | null>(null);

    const containerRef = useRef<HTMLDivElement>(null);
    const triggerRef = useRef<HTMLButtonElement>(null);
    const dropdownRef = useRef<HTMLDivElement>(null);

    const selectedOption = options.find(option => option.value === value);

    /*
     * Calcula la posición y el ancho del dropdown
     * directamente a partir del trigger.
     */
    const updateDropdownPosition = useCallback(() => {
        const trigger = triggerRef.current;

        if (!trigger) {
            return;
        }

        const rect = trigger.getBoundingClientRect();

        setDropdownPosition({
            top: rect.bottom + 6,
            left: rect.left,
            width: rect.width
        });
    }, []);

    /*
     * Actualiza la posición al abrir.
     */
    useEffect(() => {
        if (!open) {
            setDropdownPosition(null);
            return;
        }

        updateDropdownPosition();

        requestAnimationFrame(() => {
            updateDropdownPosition();
        });
    }, [open, updateDropdownPosition]);

    /*
     * Mantiene el dropdown pegado al selector
     * durante scroll y resize.
     */
    useEffect(() => {
        if (!open) {
            return;
        }

        const handlePositionUpdate = () => {
            updateDropdownPosition();
        };

        window.addEventListener("resize", handlePositionUpdate);

        window.addEventListener("scroll", handlePositionUpdate, true);

        return () => {
            window.removeEventListener("resize", handlePositionUpdate);

            window.removeEventListener("scroll", handlePositionUpdate, true);
        };
    }, [open, updateDropdownPosition]);

    /*
     * Cierra al pulsar fuera tanto del selector
     * como del dropdown que está en document.body.
     */
    useEffect(() => {
        if (!open) {
            return;
        }

        function handlePointerDown(event: PointerEvent) {
            const target = event.target as Node;

            if (containerRef.current?.contains(target) || dropdownRef.current?.contains(target)) {
                return;
            }

            setOpen(false);
        }

        document.addEventListener("pointerdown", handlePointerDown);

        return () => {
            document.removeEventListener("pointerdown", handlePointerDown);
        };
    }, [open]);

    /*
     * Si el componente se deshabilita mientras está abierto,
     * cerramos el dropdown.
     */
    useEffect(() => {
        if (disabled && open) {
            setOpen(false);
        }
    }, [disabled, open]);

    function selectOption(optionValue: string) {
        onChange(optionValue);
        setOpen(false);
    }

    const dropdown =
        open && dropdownPosition && typeof document !== "undefined"
            ? createPortal(
                  <div
                      ref={dropdownRef}
                      className="form-select-dropdown"
                      style={{
                          top: dropdownPosition.top,
                          left: dropdownPosition.left,
                          width: dropdownPosition.width
                      }}
                  >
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
                  </div>,
                  document.body
              )
            : null;

    return (
        <>
            <div
                ref={containerRef}
                className={`form-select ${open ? "form-select--open" : ""} ${disabled ? "form-select--disabled" : ""}`}
            >
                <button
                    ref={triggerRef}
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
            </div>

            {dropdown}
        </>
    );
}
