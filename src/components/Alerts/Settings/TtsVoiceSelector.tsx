// src/components/Alerts/Settings/TtsVoiceSelector.tsx

import { useEffect, useMemo, useRef, useState } from "react";

import { Check, ChevronDown, LoaderCircle, Play, Search, Square, Volume2 } from "lucide-react";

import { t } from "@wavyn/core/i18n";
import type { TikTokVoice, TtsVoice } from "@/shared/models/TtsVoice";

interface Props {
    voices: readonly TtsVoice[];

    value: TikTokVoice | "";

    testText: string;

    loading?: boolean;

    previewVoiceId?: TikTokVoice;

    previewState?: "idle" | "loading" | "playing";

    onChange(value: TikTokVoice): void;

    onPreview(voice: TtsVoice): void;

    onStopPreview(): void;
}

export default function TtsVoiceSelector({
    voices,

    value,

    testText,

    loading = false,

    previewVoiceId,

    previewState = "idle",

    onChange,

    onPreview,

    onStopPreview
}: Readonly<Props>) {
    const [open, setOpen] = useState(false);

    const [search, setSearch] = useState("");

    const containerRef = useRef<HTMLDivElement>(null);

    const searchRef = useRef<HTMLInputElement>(null);

    const selectedVoice = useMemo(() => voices.find(voice => voice.id === value), [voices, value]);

    const filteredVoices = useMemo(() => {
        const query = search.trim().toLowerCase();

        if (!query) {
            return voices;
        }

        return voices.filter(
            voice =>
                voice.name.toLowerCase().includes(query) ||
                voice.language.toLowerCase().includes(query) ||
                voice.id.toLowerCase().includes(query)
        );
    }, [voices, search]);

    useEffect(() => {
        function handlePointerDown(event: PointerEvent) {
            if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
                setOpen(false);
                setSearch("");
            }
        }

        document.addEventListener("pointerdown", handlePointerDown);

        return () => {
            document.removeEventListener("pointerdown", handlePointerDown);
        };
    }, []);

    useEffect(() => {
        if (!open) {
            return;
        }

        requestAnimationFrame(() => {
            searchRef.current?.focus();
        });
    }, [open]);

    function selectVoice(voice: TtsVoice) {
        onChange(voice.id);

        setOpen(false);

        setSearch("");
    }

    function previewVoice(event: React.MouseEvent, voice: TtsVoice) {
        event.stopPropagation();

        const isCurrentPreview = previewVoiceId === voice.id;

        if (isCurrentPreview && previewState === "playing") {
            onStopPreview();

            return;
        }

        if (isCurrentPreview && previewState === "loading") {
            return;
        }

        onPreview(voice);
    }

    function renderPreviewIcon(voice: TtsVoice) {
        const isCurrentPreview = previewVoiceId === voice.id;

        if (isCurrentPreview && previewState === "loading") {
            return (
                <LoaderCircle
                    size={13}
                    className="tts-voice-selector-spinner"
                />
            );
        }

        if (isCurrentPreview && previewState === "playing") {
            return <Square size={12} />;
        }

        return <Play size={13} />;
    }

    function getPreviewLabel(voice: TtsVoice) {
        const isCurrentPreview = previewVoiceId === voice.id;

        if (isCurrentPreview && previewState === "loading") {
            return t("app.ttsVoiceSelector.loading", { name: voice.name });
        }

        if (isCurrentPreview && previewState === "playing") {
            return t("app.ttsVoiceSelector.stop", { name: voice.name });
        }

        return t("app.ttsVoiceSelector.test", { name: voice.name });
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
                disabled={loading}
                onClick={() => {
                    setOpen(!open);
                    setSearch("");
                }}
            >
                <div className="tts-voice-selector-trigger-icon">
                    <Volume2 size={15} />
                </div>

                <span className="tts-voice-selector-trigger-value">
                    {loading
                        ? t("app.ttsVoiceSelector.loadingVoices")
                        : selectedVoice
                          ? `${selectedVoice.name} (${selectedVoice.language})`
                          : t("app.ttsVoiceSelector.selectAVoice")}
                </span>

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
                            placeholder={t("app.ttsVoiceSelector.searchForAVoice")}
                            value={search}
                            onChange={event => setSearch(event.target.value)}
                        />
                    </div>

                    <div
                        className="tts-voice-selector-list"
                        role="listbox"
                    >
                        {filteredVoices.map(voice => {
                            const selected = voice.id === value;

                            const isCurrentPreview = previewVoiceId === voice.id;

                            const isLoading = isCurrentPreview && previewState === "loading";

                            const isPlaying = isCurrentPreview && previewState === "playing";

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
                                        className="tts-voice-selector-option-select"
                                        onClick={() => selectVoice(voice)}
                                    >
                                        <div className="tts-voice-selector-option-content">
                                            <span>{voice.name}</span>

                                            <small>{voice.language}</small>
                                        </div>

                                        {selected && <Check size={14} />}
                                    </button>

                                    <button
                                        type="button"
                                        className={`tts-voice-selector-option-preview ${
                                            isLoading ? "tts-voice-selector-option-preview--loading" : ""
                                        } ${isPlaying ? "tts-voice-selector-option-preview--playing" : ""}`}
                                        aria-label={getPreviewLabel(voice)}
                                        title={
                                            !testText.trim()
                                                ? t("app.ttsVoiceSelector.enterATextToTestThe")
                                                : getPreviewLabel(voice)
                                        }
                                        disabled={!testText.trim() || isLoading}
                                        onClick={event => previewVoice(event, voice)}
                                    >
                                        {renderPreviewIcon(voice)}
                                    </button>
                                </div>
                            );
                        })}

                        {!loading && filteredVoices.length === 0 && (
                            <div className="tts-voice-selector-message">{t("app.ttsVoiceSelector.noVoicesFound")}</div>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
}
