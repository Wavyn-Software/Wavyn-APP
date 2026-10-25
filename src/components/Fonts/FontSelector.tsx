"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { createPortal } from "react-dom";

import { Check, ChevronDown, Search, Type } from "lucide-react";

import { SkeletonList } from "@/components/Panel/Skeleton";

import useFonts from "@/hooks/useFonts";

interface Props {
    fontId: string;
    fontFamily: string;
    onChange(fontId: string, fontFamily: string, fontWeights: number[]): void;
}

const SYSTEM_FONTS = ["Arial", "Verdana", "Georgia", "Times New Roman", "Trebuchet MS", "Courier New"];
export const SYSTEM_FONT_WEIGHTS = [400, 600, 700, 800];

export function isSystemFont(fontId: string): boolean {
    return !fontId || fontId === "default";
}

interface DropdownPosition {
    top: number;
    left: number;
    width: number;
}

export default function FontSelector({ fontId, fontFamily, onChange }: Readonly<Props>) {
    const { fonts, loading, error } = useFonts();

    const [open, setOpen] = useState(false);
    const [search, setSearch] = useState("");

    const [dropdownPosition, setDropdownPosition] = useState<DropdownPosition | null>(null);

    const containerRef = useRef<HTMLDivElement>(null);
    const triggerRef = useRef<HTMLButtonElement>(null);
    const dropdownRef = useRef<HTMLDivElement>(null);
    const searchRef = useRef<HTMLInputElement>(null);

    const filteredSystemFonts = useMemo(() => {
        const value = search.trim().toLowerCase();

        if (!value) {
            return SYSTEM_FONTS;
        }

        return SYSTEM_FONTS.filter(family => family.toLowerCase().includes(value));
    }, [search]);

    const filteredFonts = useMemo(() => {
        const value = search.trim().toLowerCase();

        if (!value) {
            return fonts;
        }

        return fonts.filter(font => font.family.toLowerCase().includes(value));
    }, [fonts, search]);

    /*
     * Calcula la posición del dropdown respecto al viewport.
     * Como el dropdown usa position: fixed, getBoundingClientRect()
     * nos da exactamente las coordenadas que necesitamos.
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
     * Actualiza posición al abrir.
     */
    useEffect(() => {
        if (!open) {
            setDropdownPosition(null);
            return;
        }

        updateDropdownPosition();

        requestAnimationFrame(() => {
            updateDropdownPosition();
            searchRef.current?.focus();
        });
    }, [open, updateDropdownPosition]);

    /*
     * Mantiene el dropdown pegado al selector mientras
     * se hace scroll o cambia el tamaño de la ventana.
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
     * Cierra al pulsar fuera tanto del selector como
     * del dropdown que ahora está en document.body.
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
     * Limpia la búsqueda al cerrar.
     */
    useEffect(() => {
        if (!open) {
            setSearch("");
        }
    }, [open]);

    function selectFont(id: string, family: string, weights: number[] = []) {
        onChange(id, family, weights);
        setOpen(false);
        setSearch("");
    }

    const dropdown =
        open && dropdownPosition && typeof document !== "undefined"
            ? createPortal(
                  <div
                      ref={dropdownRef}
                      className="font-selector-dropdown"
                      style={{
                          top: dropdownPosition.top,
                          left: dropdownPosition.left,
                          width: dropdownPosition.width
                      }}
                  >
                      <div className="font-selector-search">
                          <Search size={14} />

                          <input
                              ref={searchRef}
                              type="search"
                              placeholder="Buscar tipografía..."
                              value={search}
                              onChange={event => setSearch(event.target.value)}
                          />
                      </div>

                      <div
                          className="font-selector-list"
                          role="listbox"
                      >
                          {filteredSystemFonts.length > 0 && (
                              <>
                                  <div className="font-selector-section">Fuentes del sistema</div>

                                  {filteredSystemFonts.map(family => {
                                      const selected = isSystemFont(fontId) && fontFamily === family;

                                      return (
                                          <button
                                              key={family}
                                              type="button"
                                              role="option"
                                              aria-selected={selected}
                                              className={`font-selector-option ${
                                                  selected ? "font-selector-option--selected" : ""
                                              }`}
                                              onClick={() => selectFont("", family, SYSTEM_FONT_WEIGHTS)}
                                          >
                                              <div className="font-selector-option-content">
                                                  <span
                                                      style={{
                                                          fontFamily: family
                                                      }}
                                                  >
                                                      {family}
                                                  </span>

                                                  <small>Sistema</small>
                                              </div>

                                              {selected && <Check size={14} />}
                                          </button>
                                      );
                                  })}
                              </>
                          )}

                          {!loading && filteredFonts.length > 0 && (
                              <>
                                  <div className="font-selector-section">Google Fonts</div>

                                  {filteredFonts.map(font => {
                                      const selected = fontId === font.id;

                                      return (
                                          <button
                                              key={font.id}
                                              type="button"
                                              role="option"
                                              aria-selected={selected}
                                              className={`font-selector-option ${
                                                  selected ? "font-selector-option--selected" : ""
                                              }`}
                                              onClick={() => selectFont(font.id, font.family, font.weights)}
                                          >
                                              <div className="font-selector-option-content">
                                                  <span>{font.family}</span>

                                                  <small>{font.category}</small>
                                              </div>

                                              {selected && <Check size={14} />}
                                          </button>
                                      );
                                  })}
                              </>
                          )}

                          {loading && (
                              <SkeletonList
                                  count={5}
                                  height={34}
                                  className="font-selector-skeleton"
                              />
                          )}

                          {!loading && !error && filteredSystemFonts.length === 0 && filteredFonts.length === 0 && (
                              <div className="font-selector-message">No se encontraron tipografías.</div>
                          )}

                          {error && <div className="font-selector-message font-selector-message--error">{error}</div>}
                      </div>
                  </div>,
                  document.body
              )
            : null;

    return (
        <>
            <div
                ref={containerRef}
                className={`font-selector ${open ? "font-selector--open" : ""}`}
            >
                <button
                    ref={triggerRef}
                    type="button"
                    className="font-selector-trigger"
                    aria-haspopup="listbox"
                    aria-expanded={open}
                    onClick={() => setOpen(current => !current)}
                >
                    <div className="font-selector-trigger-icon">
                        <Type size={15} />
                    </div>

                    <span
                        className="font-selector-trigger-value"
                        style={{
                            fontFamily
                        }}
                    >
                        {fontFamily}
                    </span>

                    <ChevronDown
                        size={15}
                        className="font-selector-trigger-chevron"
                    />
                </button>
            </div>

            {dropdown}
        </>
    );
}
