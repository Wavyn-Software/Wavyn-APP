// src/app/(panel)/panel/social-media/page.tsx

"use client";

import { Eye, EyeOff, Share2, X } from "lucide-react";

import AutosaveStatus from "@/components/Autosave/AutosaveStatus";

import useAutosaveStatus from "@/hooks/useAutosaveStatus";
import useSocialMediaSettings from "@/hooks/useSocialMediaSettings";

import useSocket from "@/core/socket/useSocket";

import { MessageType } from "@/shared/socket/MessageType";

import AlignmentBottons from "@/components/Panel/AlignmentBottons";
import { DEFAULT_SOCIAL_MEDIA_SETTINGS, SocialMediaSettings, SocialMediaStyle } from "@/shared/models/SocialMediaSettings";

import ResetButton from "@/components/Panel/ResetButton";
import SocialMediaField, { SocialMediaFontOptions } from "@/components/SocialMedia/SocialMediaField";

export default function EventPanel() {
    const socket = useSocket();

    const { settings, setSettings, loading, saving } = useSocialMediaSettings({
        onSaved: settings => {
            socket.send({
                type: MessageType.SocialMediaSettingsUpdated,
                data: settings
            });
        }
    });

    const autosaveStatus = useAutosaveStatus(saving);

    function change<K extends keyof SocialMediaSettings>(key: K, value: SocialMediaSettings[K]) {
        setSettings(current => ({
            ...current,

            [key]: value
        }));
    }

    function changeStyle(key: "titleStyle" | "subtitleStyle", values: Partial<SocialMediaStyle>) {
        setSettings(current => ({
            ...current,

            [key]: {
                ...current[key],

                ...values
            }
        }));
    }

    function changeFont(type: "title" | "subtitle", fontId: string, fontFamily: string, fontWeights: number[]) {
        setSettings(current => {
            return {
                ...current,
                [type === "title" ? "titleStyle" : "subtitleStyle"]: {
                    ...current[type === "title" ? "titleStyle" : "subtitleStyle"],
                    fontId,
                    fontFamily,
                    fontWeight: fontWeights[0] ?? 400
                }
            };
        });
    }

    if (loading) {
        return (
            <main className="social-media-panel">
                <div className="social-media-panel__loading">Cargando configuración...</div>
            </main>
        );
    }

    return (
        <main className="social-media-panel">
            <header className="social-media-panel__header">
                <div className="social-media-panel__title">
                    <Share2 size={17} />

                    <span>Redes Sociales</span>
                </div>

                <div className="social-media-panel__header-status">
                    <AutosaveStatus status={autosaveStatus} />

                    <button
                        type="button"
                        className={`social-media-panel__visibility ${
                            settings.visible
                                ? "social-media-panel__visibility--visible"
                                : "social-media-panel__visibility--hidden"
                        }`}
                        title={settings.visible ? "Ocultar overlay" : "Mostrar overlay"}
                        onClick={() => change("visible", !settings.visible)}
                    >
                        {settings.visible ? <Eye size={15} /> : <EyeOff size={15} />}

                        {settings.visible ? "Overlay visible" : "Overlay oculto"}
                    </button>
                </div>
            </header>

            <div className="social-media-panel__fields">
                <SocialMediaField
                    title="Título"
                    headerAction={
                        <ResetButton
                            value={settings.titleStyle}
                            defaultValue={DEFAULT_SOCIAL_MEDIA_SETTINGS.titleStyle}
                            onReset={() => changeStyle("titleStyle", DEFAULT_SOCIAL_MEDIA_SETTINGS.titleStyle)}
                        />
                    }
                >
                    <SocialMediaFontOptions
                        fontId={settings.titleStyle.fontId}
                        fontFamily={settings.titleStyle.fontFamily}
                        fontSize={settings.titleStyle.fontSize}
                        fontWeight={settings.titleStyle.fontWeight}
                        onFontChange={(fontId, fontFamily, fontWeights) => changeFont("title", fontId, fontFamily, fontWeights)}
                        onFontSizeChange={fontSize =>
                            changeStyle("titleStyle", {
                                fontSize
                            })
                        }
                        onFontWeightChange={fontWeight =>
                            changeStyle("titleStyle", {
                                fontWeight
                            })
                        }
                    />
                </SocialMediaField>

                <SocialMediaField
                    title="Subtítulo"
                    headerAction={
                        <ResetButton
                            value={settings.subtitleStyle}
                            defaultValue={DEFAULT_SOCIAL_MEDIA_SETTINGS.subtitleStyle}
                            onReset={() => changeStyle("subtitleStyle", DEFAULT_SOCIAL_MEDIA_SETTINGS.subtitleStyle)}
                        />
                    }
                >
                    <SocialMediaFontOptions
                        fontId={settings.subtitleStyle.fontId}
                        fontFamily={settings.subtitleStyle.fontFamily}
                        fontSize={settings.subtitleStyle.fontSize}
                        fontWeight={settings.subtitleStyle.fontWeight}
                        onFontChange={(fontId, fontFamily, fontWeights) =>
                            changeFont("subtitle", fontId, fontFamily, fontWeights)
                        }
                        onFontSizeChange={fontSize =>
                            changeStyle("subtitleStyle", {
                                fontSize
                            })
                        }
                        onFontWeightChange={fontWeight =>
                            changeStyle("subtitleStyle", {
                                fontWeight
                            })
                        }
                    />
                </SocialMediaField>
            </div>
        </main>
    );
}
