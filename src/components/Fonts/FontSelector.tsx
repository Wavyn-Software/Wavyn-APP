// src/components/Fonts/FontSelector.tsx
"use client";

import { useEffect, useMemo, useRef, useState } from "react";

import { Check, ChevronDown, Search, Type } from "lucide-react";

import useFonts from "@/hooks/useFonts";

interface Props {
    fontId: string;

    fontFamily: string;

    onChange(fontId: string, fontFamily: string, fontWeights: number[]): void;
}

const SYSTEM_FONTS = ["Arial", "Verdana", "Georgia", "Times New Roman", "Trebuchet MS", "Courier New"];

export default function FontSelector({ fontId, fontFamily, onChange }: Readonly<Props>) {
    const { fonts, loading, error } = useFonts();

    const [open, setOpen] = useState(false);

    const [search, setSearch] = useState("");

    const containerRef = useRef<HTMLDivElement>(null);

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

    useEffect(() => {
        if (!open) {
            setSearch("");

            return;
        }

        requestAnimationFrame(() => {
            searchRef.current?.focus();
        });
    }, [open]);

    function selectFont(id: string, family: string, weights: number[] = []) {
        onChange(id, family, weights);

        setOpen(false);
        setSearch("");
    }

    return (
        <div
            ref={containerRef}
            className={`font-selector ${open ? "font-selector--open" : ""}`}
        >
            <button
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

            {open && (
                <div className="font-selector-dropdown">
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
                                    const selected = !fontId && fontFamily === family;

                                    return (
                                        <button
                                            key={family}
                                            type="button"
                                            role="option"
                                            aria-selected={selected}
                                            className={`font-selector-option ${selected ? "font-selector-option--selected" : ""}`}
                                            onClick={() => selectFont("", family, [400, 600, 800])}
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
                                            className={`font-selector-option ${selected ? "font-selector-option--selected" : ""}`}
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

                        {loading && <div className="font-selector-message">Cargando tipografías...</div>}

                        {!loading && !error && filteredSystemFonts.length === 0 && filteredFonts.length === 0 && (
                            <div className="font-selector-message">No se encontraron tipografías.</div>
                        )}

                        {error && <div className="font-selector-message font-selector-message--error">{error}</div>}
                    </div>
                </div>
            )}
        </div>
    );
}
