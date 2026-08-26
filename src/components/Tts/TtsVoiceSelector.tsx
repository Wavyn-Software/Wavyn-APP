// src/components/Tts/TtsVoiceSelector.tsx

"use client";

import { useEffect, useMemo, useRef, useState } from "react";

import { Check, ChevronDown, Mic, Play, Search } from "lucide-react";

import type { TtsVoice } from "@/shared/models/TtsVoice";

interface Props {
    voices: readonly TtsVoice[];

    voiceId?: string;

    testText: string;

    onChange(voiceId: string): void;

    onTest(voiceId: string): void;
}

export default function TtsVoiceSelector({
    voices,

    voiceId,

    testText,

    onChange,

    onTest
}: Readonly<Props>) {
    const [open, setOpen] = useState(false);

    const [search, setSearch] = useState("");

    const containerRef = useRef<HTMLDivElement>(null);

    const searchRef = useRef<HTMLInputElement>(null);

    const filteredVoices = useMemo(() => {
        const value = search.trim().toLowerCase();

        if (!value) {
            return voices;
        }

        return voices.filter(
            voice =>
                voice.name.toLowerCase().includes(value) ||
                voice.language.toLowerCase().includes(value) ||
                voice.id.toLowerCase().includes(value)
        );
    }, [voices, search]);

    const selectedVoice = useMemo(() => voices.find(voice => voice.id === voiceId), [voices, voiceId]);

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

    function selectVoice(id: string) {
        onChange(id);

        setOpen(false);

        setSearch("");
    }

    function handleTest(
        event: React.MouseEvent<HTMLButtonElement>,

        voiceId: string
    ) {
        event.stopPropagation();

        if (!testText.trim()) {
            return;
        }

        onTest(voiceId);
    }

    return (
        <div
            ref={containerRef}
            className={`tts-voice-selector ${open ? "tts-voice-selector--open" : ""}`}
        >
            <button
                type="button"
                className="tts-voice-selector-trigger"
                aria-haspopup="listbox"
                aria-expanded={open}
                onClick={() => setOpen(current => !current)}
            >
                <div className="tts-voice-selector-trigger-icon">
                    <Mic size={15} />
                </div>

                <span className="tts-voice-selector-trigger-value">{selectedVoice ? selectedVoice.name : "Seleccionar voz"}</span>

                <ChevronDown
                    size={15}
                    className="tts-voice-selector-trigger-chevron"
                />
            </button>

            {open && (
                <div className="tts-voice-selector-dropdown">
                    <div className="tts-voice-selector-search">
                        <Search size={14} />

                        <input
                            ref={searchRef}
                            type="search"
                            placeholder="Buscar voz..."
                            value={search}
                            onChange={event => setSearch(event.target.value)}
                        />
                    </div>

                    <div
                        className="tts-voice-selector-list"
                        role="listbox"
                    >
                        {filteredVoices.map(voice => {
                            const selected = voice.id === voiceId;

                            return (
                                <div
                                    key={voice.id}
                                    className={`tts-voice-selector-option ${
                                        selected ? "tts-voice-selector-option--selected" : ""
                                    }`}
                                >
                                    <button
                                        type="button"
                                        role="option"
                                        aria-selected={selected}
                                        className="tts-voice-selector-option-main"
                                        onClick={() => selectVoice(voice.id)}
                                    >
                                        <div className="tts-voice-selector-option-content">
                                            <span>{voice.name}</span>

                                            <small>
                                                {voice.language}

                                                {" · "}

                                                {voice.id}
                                            </small>
                                        </div>

                                        {selected && <Check size={14} />}
                                    </button>

                                    <button
                                        type="button"
                                        className="tts-voice-selector-option-test"
                                        title={`Probar ${voice.name}`}
                                        aria-label={`Probar ${voice.name}`}
                                        disabled={!testText.trim()}
                                        onClick={event => handleTest(event, voice.id)}
                                    >
                                        <Play size={14} />
                                    </button>
                                </div>
                            );
                        })}

                        {filteredVoices.length === 0 && (
                            <div className="tts-voice-selector-message">No se encontraron voces.</div>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
}
