// src/components/Timers/SoundField.tsx

import { Music, Play, Square, Upload, VolumeX } from "lucide-react";
import { useRef } from "react";

import { t } from "@wavyn/core/i18n";
import { PanelField, PercentRange } from "@wavyn/core/components/Panel/Fields";
import Select from "@wavyn/core/components/ui/Select";

import UploadAsset, { type UploadAssetRef } from "@/components/Assets/UploadAsset";

import useAssets from "@/hooks/useAssets";
import useAudioPreview from "@/hooks/useAudioPreview";

import AssetType from "@/shared/models/AssetType";
import type { TimerSound } from "@/shared/models/TimersSettings";

/** Los sonidos de la biblioteca y el que se está escuchando: uno solo para todos los campos de un temporizador. */
export function useSounds() {
    const { assets, loading, reload } = useAssets();
    const { playing, play, setVolume } = useAudioPreview();

    return {
        list: assets.filter(asset => asset.type === AssetType.Audio).sort((a, b) => a.name.localeCompare(b.name)),
        loading,
        reload,
        playing,
        play,
        setVolume
    };
}

interface Props {
    label: string;
    value: TimerSound;
    sounds: ReturnType<typeof useSounds>;
    onChange: (values: Partial<TimerSound>) => void;
}

/** Un sonido de la biblioteca (o ninguno) y su volumen: dos campos para una `timer-row`. Se puede escuchar y subir uno nuevo. */
export default function SoundField({ label, value, sounds, onChange }: Readonly<Props>) {
    const upload = useRef<UploadAssetRef>(null);

    const { sound, soundVolume } = value;
    const playing = sound !== "" && sounds.playing === sound;
    const missing = sound !== "" && !sounds.loading && !sounds.list.some(({ path }) => path === sound);
    const playLabel = playing ? t("app.timers.stopSound") : t("app.timers.playSound");

    return (
        <>
            <PanelField
                label={label}
                className="timer-row__sound"
            >
                <div className="timer-sound">
                    <Select
                        label={label}
                        value={sound}
                        searchable={sounds.list.length > 8}
                        options={[
                            { value: "", label: t("app.timers.noSound"), icon: VolumeX },
                            ...(missing ? [{ value: sound, label: t("app.timers.missingSound"), icon: VolumeX }] : []),
                            ...sounds.list.map(({ path, name }) => ({ value: path, label: name, icon: Music }))
                        ]}
                        onChange={next => onChange({ sound: next })}
                    />

                    <button
                        type="button"
                        className="panel-button"
                        aria-label={playLabel}
                        title={playLabel}
                        disabled={!sound || missing}
                        onClick={() => sounds.play(sound, soundVolume)}
                    >
                        {playing ? <Square size={14} /> : <Play size={14} />}
                    </button>

                    <button
                        type="button"
                        className="panel-button"
                        aria-label={t("app.timers.uploadSound")}
                        title={t("app.timers.uploadSound")}
                        onClick={() => upload.current?.open()}
                    >
                        <Upload size={14} />
                    </button>

                    <UploadAsset
                        ref={upload}
                        type={AssetType.Audio}
                        onUploaded={sounds.reload}
                    />
                </div>
            </PanelField>

            <PanelField
                label={t("app.alertSettingsPanel.volume")}
                className="panel-field--range"
            >
                <PercentRange
                    label={t("app.alertSettingsPanel.soundVolume")}
                    value={soundVolume}
                    onChange={next => {
                        if (playing) sounds.setVolume(next);
                        onChange({ soundVolume: next });
                    }}
                />
            </PanelField>
        </>
    );
}
