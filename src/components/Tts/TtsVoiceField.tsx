// src/components/Tts/TtsVoiceField.tsx

import { LoaderCircle, Play, Square } from "lucide-react";
import { type ReactNode, useEffect, useState } from "react";

import { t } from "@wavyn/core/i18n";
import { PanelField } from "@wavyn/core/components/Panel/Fields";
import { useToast } from "@wavyn/core/toast/ToastContext";

import TtsVoiceSelector from "@/components/Alerts/Settings/TtsVoiceSelector";
import useTtsVoices from "@/hooks/useTtsVoices";
import { randomUsername } from "@/lib/randomUsername";
import TtsPreviewService from "@/services/TtsPreviewService";
import type { TikTokVoice } from "@/shared/models/TtsVoice";

interface Props {
    value: TikTokVoice;
    defaultValue: TikTokVoice;
    /** De 0 a 1: la prueba suena como sonará. */
    volume: number;
    /** La prueba dice antes un autor cualquiera, como se leerá. */
    sayAuthor: boolean;
    onChange: (voice: TikTokVoice) => void;
    /** Los campos al lado de la voz. */
    children: ReactNode;
}

/** La voz y, debajo, un texto para probarla (la elegida, o cualquiera de la lista). */
export default function TtsVoiceField({ value, defaultValue, volume, sayAuthor, onChange, children }: Readonly<Props>) {
    const toast = useToast();
    const { voices, loading } = useTtsVoices();
    const [text, setText] = useState(t("app.alertSettingsPanel.thisIsATestOfThe"));
    const [preview, setPreview] = useState({ state: TtsPreviewService.getState(), voice: TtsPreviewService.getVoiceId() });

    useEffect(() => {
        const unsubscribe = TtsPreviewService.subscribe((state, voice) => setPreview({ state, voice }));

        return () => {
            unsubscribe();
            TtsPreviewService.stop();
        };
    }, []);

    useEffect(() => TtsPreviewService.setVolume(volume), [volume]);

    const { state } = preview;

    async function play(voice: TikTokVoice) {
        const message = text.trim();
        // Como en desktop/src/server/tts.rs: los guiones bajos no se leen
        const author = randomUsername().replaceAll("_", " ");

        try {
            await TtsPreviewService.play(sayAuthor ? t("app.desktop.tts.says", { author, message }) : message, voice, volume);
        } catch (error) {
            console.error("[TTS] Error probando voz:", error);

            toast.error({
                title: t("app.alertSettingsPanel.couldntPlayTheVoice"),
                message: error instanceof Error ? error.message : t("app.alertSettingsPanel.theTTSRequestFailed")
            });
        }
    }

    const Icon = state === "loading" ? LoaderCircle : state === "playing" ? Square : Play;

    return (
        <>
            <PanelField
                label={t("app.alertSettingsPanel.voice")}
                reset={{ value, defaultValue, onReset: () => onChange(defaultValue) }}
            >
                <TtsVoiceSelector
                    voices={voices}
                    value={value}
                    testText={text}
                    loading={loading}
                    previewState={state}
                    previewVoiceId={preview.voice}
                    onChange={onChange}
                    onPreview={voice => void play(voice.id as TikTokVoice)}
                    onStopPreview={() => TtsPreviewService.stop()}
                />
            </PanelField>

            {children}

            <PanelField
                className="tts-fields__test"
                label={t("app.alertSettingsPanel.testText")}
            >
                <div className="alert-settings-tts-test">
                    <input
                        className="panel-input panel-text"
                        type="text"
                        maxLength={300}
                        placeholder={t("app.alertSettingsPanel.writeATextToTestThe")}
                        value={text}
                        onChange={event => setText(event.target.value)}
                    />

                    <button
                        type="button"
                        className="panel-button panel-button--icon"
                        aria-label={t("app.alertSettingsPanel.testVoice")}
                        title={t("app.alertSettingsPanel.testVoice")}
                        disabled={state === "loading" || !text.trim()}
                        onClick={() => (state === "playing" ? TtsPreviewService.stop() : void play(value))}
                    >
                        <Icon
                            size={state === "playing" ? 12 : 14}
                            className={state === "loading" ? "panel-spin" : undefined}
                        />
                    </button>
                </div>
            </PanelField>
        </>
    );
}
