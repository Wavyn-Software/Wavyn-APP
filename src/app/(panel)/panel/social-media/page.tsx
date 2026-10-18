// src/app/(panel)/panel/social-media/page.tsx

"use client";

import { ArrowDown, ArrowUp, Code2, Eye, EyeOff, Plus, Share2, Trash2 } from "lucide-react";
import Link from "next/link";

import AutosaveStatus from "@/components/Autosave/AutosaveStatus";

import useAutosaveStatus from "@/hooks/useAutosaveStatus";
import useSocialMediaSettings from "@/hooks/useSocialMediaSettings";

import useSocket from "@/core/socket/useSocket";

import { MessageType } from "@/shared/socket/MessageType";

import {
    DEFAULT_SOCIAL_MEDIA_SETTINGS,
    SocialMediaIconStyle,
    SocialMediaSettings,
    SocialMediaStyle
} from "@/shared/models/SocialMediaSettings";

import ResetButton from "@/components/Panel/ResetButton";
import SocialMediaField, {
    SocialMediaColorOption,
    SocialMediaFontOptions,
    SocialMediaNumberOption
} from "@/components/SocialMedia/SocialMediaField";
import Loading from "@/components/Panel/Loading";
import NumberInput from "@/components/Panel/NumberInput";
import IconPicker, { ICON_OPTIONS } from "@/components/Icons/IconPicker";
import SocialMediaPreview from "@/components/SocialMedia/SocialMediaPreview";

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

    function changeStyle(
        key: "titleStyle" | "subtitleStyle" | "iconStyle",
        values: Partial<SocialMediaStyle> | Partial<SocialMediaIconStyle>
    ) {
        setSettings(current => ({
            ...current,

            [key]: {
                ...current[key],

                ...values
            }
        }));
    }

    function moveSocialMedia(index: number, direction: -1 | 1) {
        setSettings(current => {
            const newIndex = index + direction;

            if (newIndex < 0 || newIndex >= current.list.length) {
                return current;
            }

            const list = [...current.list];
            [list[index], list[newIndex]] = [list[newIndex], list[index]];

            return {
                ...current,
                list
            };
        });
    }

    function removeSocialMedia(index: number) {
        setSettings(current => ({
            ...current,
            list: current.list.filter((_, i) => i !== index)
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

    function addSocialMedia() {
        setSettings(current => ({
            ...current,

            list: [
                ...current.list,
                {
                    icon: "twitch",
                    title: "Twitch",
                    subtitle: "Subtítulo"
                }
            ]
        }));
    }

    if (loading) {
        return (
            <main className="socialmedia-panel">
                <Loading message="Cargando configuración..." />
            </main>
        );
    }

    return (
        <main className="socialmedia-panel">
            <header className="socialmedia-panel__header">
                <div className="socialmedia-panel__title">
                    <Share2 size={17} />

                    <span>Redes Sociales</span>
                </div>

                <div className="socialmedia-panel__header-status">
                    <AutosaveStatus status={autosaveStatus} />

                    <Link href="/custom/social-media" className="custom-editor__shortcut">
                        <Code2 size={15} /> Código
                    </Link>

                    <button
                        type="button"
                        className={`socialmedia-panel__visibility ${
                            settings.visible ? "socialmedia-panel__visibility--visible" : "socialmedia-panel__visibility--hidden"
                        }`}
                        title={settings.visible ? "Ocultar overlay" : "Mostrar overlay"}
                        onClick={() => change("visible", !settings.visible)}
                    >
                        {settings.visible ? <Eye size={15} /> : <EyeOff size={15} />}

                        {settings.visible ? "Overlay visible" : "Overlay oculto"}
                    </button>
                </div>
            </header>

            <SocialMediaPreview settings={settings} />

            <div className="socialmedia-panel__fields">
                <SocialMediaField title="Dimensiones">
                    <SocialMediaNumberOption
                        label="Ancho del banner"
                        value={settings.width}
                        min={100}
                        max={3000}
                        step={10}
                        unit="px"
                        defaultValue={DEFAULT_SOCIAL_MEDIA_SETTINGS.width}
                        onChange={value => change("width", value)}
                        onReset={() => change("width", DEFAULT_SOCIAL_MEDIA_SETTINGS.width)}
                    />
                </SocialMediaField>

                <SocialMediaField title="Tiempos de espera">
                    <div className="socialmedia-panel-field__options__timer">
                        <SocialMediaNumberOption
                            label="Tiempo de espera"
                            value={settings.waitTime}
                            min={0}
                            max={200}
                            unit="s"
                            defaultValue={DEFAULT_SOCIAL_MEDIA_SETTINGS.waitTime}
                            onChange={value => change("waitTime", value)}
                            onReset={() => change("waitTime", DEFAULT_SOCIAL_MEDIA_SETTINGS.waitTime)}
                        />

                        <label className="socialmedia-panel-field__option">
                            <span>Tiempo de visualización</span>

                            <div className="socialmedia-panel-control-with-reset">
                            <div className="socialmedia-panel-number">
                                <NumberInput
                                    min={0}
                                    max={200}
                                    step={1}
                                    value={settings.viewTime}
                                    onChange={event => change("viewTime", Number(event.target.value))}
                                />
                                <span>s</span>
                            </div>
                            <ResetButton
                                value={settings.viewTime}
                                defaultValue={DEFAULT_SOCIAL_MEDIA_SETTINGS.viewTime}
                                onReset={() => change("viewTime", DEFAULT_SOCIAL_MEDIA_SETTINGS.viewTime)}
                            />
                            </div>
                        </label>
                    </div>
                </SocialMediaField>

                <SocialMediaField
                    title="Iconos"
                    headerAction={
                        <>
                            <label className="event-panel-switch">
                                <input
                                    type="checkbox"
                                    checked={settings.iconStyle.visible}
                                    onChange={event => changeStyle("iconStyle", { visible: event.target.checked })}
                                />

                                <span className="event-panel-switch__slider" />

                                <span>{settings.iconStyle.visible ? "Visible" : "Oculto"}</span>
                            </label>
                            <ResetButton
                                value={settings.iconStyle.visible}
                                defaultValue={DEFAULT_SOCIAL_MEDIA_SETTINGS.iconStyle.visible}
                                onReset={() => changeStyle("iconStyle", { visible: DEFAULT_SOCIAL_MEDIA_SETTINGS.iconStyle.visible })}
                            />
                        </>
                    }
                >
                    <div className="socialmedia-icon-settings-row">
                        <label className="socialmedia-panel-field__option">
                            <span>Tamaño</span>

                            <div className="socialmedia-panel-control-with-reset">
                            <div className="socialmedia-panel-number">
                                <NumberInput
                                    min={0}
                                    max={200}
                                    step={1}
                                    value={settings.iconStyle.size}
                                    onChange={event => changeStyle("iconStyle", { size: Number(event.target.value) })}
                                />
                                <span>px</span>
                            </div>
                            <ResetButton
                                value={settings.iconStyle.size}
                                defaultValue={DEFAULT_SOCIAL_MEDIA_SETTINGS.iconStyle.size}
                                onReset={() => changeStyle("iconStyle", { size: DEFAULT_SOCIAL_MEDIA_SETTINGS.iconStyle.size })}
                            />
                            </div>
                        </label>

                        <div className="socialmedia-icon-color-controls">
                            <label className="socialmedia-panel-switch">
                                <input
                                    type="checkbox"
                                    checked={settings.iconStyle.useDefaultColor}
                                    onChange={event => changeStyle("iconStyle", { useDefaultColor: event.target.checked })}
                                />
                                <span className="socialmedia-panel-switch__slider" />
                                <span>Color original del icono</span>
                            </label>
                            <SocialMediaColorOption
                                color={settings.iconStyle.color}
                                disabled={settings.iconStyle.useDefaultColor}
                                onChange={color => changeStyle("iconStyle", { color })}
                                defaultColor={DEFAULT_SOCIAL_MEDIA_SETTINGS.iconStyle.color}
                                resetValue={{
                                    useDefaultColor: settings.iconStyle.useDefaultColor,
                                    color: settings.iconStyle.color
                                }}
                                defaultResetValue={{
                                    useDefaultColor: DEFAULT_SOCIAL_MEDIA_SETTINGS.iconStyle.useDefaultColor,
                                    color: DEFAULT_SOCIAL_MEDIA_SETTINGS.iconStyle.color
                                }}
                                onReset={() =>
                                    changeStyle("iconStyle", {
                                        useDefaultColor: DEFAULT_SOCIAL_MEDIA_SETTINGS.iconStyle.useDefaultColor,
                                        color: DEFAULT_SOCIAL_MEDIA_SETTINGS.iconStyle.color
                                    })
                                }
                            />
                        </div>
                    </div>
                </SocialMediaField>

                <SocialMediaField
                    title="Título"
                    headerAction={
                        <>
                            <label className="event-panel-switch">
                                <input type="checkbox" checked={settings.titleStyle.visible} onChange={event => changeStyle("titleStyle", { visible: event.target.checked })} />
                                <span className="event-panel-switch__slider" />
                                <span>{settings.titleStyle.visible ? "Visible" : "Oculto"}</span>
                            </label>
                            <ResetButton
                                value={settings.titleStyle}
                                defaultValue={DEFAULT_SOCIAL_MEDIA_SETTINGS.titleStyle}
                                onReset={() => changeStyle("titleStyle", DEFAULT_SOCIAL_MEDIA_SETTINGS.titleStyle)}
                            />
                        </>
                    }
                >
                    <SocialMediaFontOptions
                        fontId={settings.titleStyle.fontId}
                        fontFamily={settings.titleStyle.fontFamily}
                        fontSize={settings.titleStyle.fontSize}
                        fontWeight={settings.titleStyle.fontWeight}
                        textColor={settings.titleStyle.color}
                        alignment={settings.titleStyle.align}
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
                        onTextColorChange={color =>
                            changeStyle("titleStyle", {
                                color
                            })
                        }
                        onAlignmentChange={alignment =>
                            changeStyle("titleStyle", {
                                align: alignment
                            })
                        }
                    />
                </SocialMediaField>

                <SocialMediaField
                    title="Subtítulo"
                    headerAction={
                        <>
                            <label className="event-panel-switch">
                                <input type="checkbox" checked={settings.subtitleStyle.visible} onChange={event => changeStyle("subtitleStyle", { visible: event.target.checked })} />
                                <span className="event-panel-switch__slider" />
                                <span>{settings.subtitleStyle.visible ? "Visible" : "Oculto"}</span>
                            </label>
                            <ResetButton value={settings.subtitleStyle} defaultValue={DEFAULT_SOCIAL_MEDIA_SETTINGS.subtitleStyle} onReset={() => changeStyle("subtitleStyle", DEFAULT_SOCIAL_MEDIA_SETTINGS.subtitleStyle)} />
                        </>
                    }
                >
                    <SocialMediaFontOptions
                        fontId={settings.subtitleStyle.fontId}
                        fontFamily={settings.subtitleStyle.fontFamily}
                        fontSize={settings.subtitleStyle.fontSize}
                        fontWeight={settings.subtitleStyle.fontWeight}
                        textColor={settings.subtitleStyle.color}
                        alignment={settings.subtitleStyle.align}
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
                        onTextColorChange={color =>
                            changeStyle("subtitleStyle", {
                                color
                            })
                        }
                        onAlignmentChange={alignment =>
                            changeStyle("subtitleStyle", {
                                align: alignment
                            })
                        }
                    />
                </SocialMediaField>

                <SocialMediaField title="Fondo">
                    <div className="socialmedia-panel-field__options__icons socialmedia-panel-field__options__icons--single">
                        <label className="socialmedia-panel-field__option">
                            <SocialMediaColorOption
                                color={settings.backgroundColor}
                                onChange={backgroundColor => change("backgroundColor", backgroundColor)}
                                defaultColor={DEFAULT_SOCIAL_MEDIA_SETTINGS.backgroundColor}
                                onReset={() => change("backgroundColor", DEFAULT_SOCIAL_MEDIA_SETTINGS.backgroundColor)}
                            />
                        </label>
                    </div>
                </SocialMediaField>

                <SocialMediaField
                    title="Redes Sociales"
                    className="socialmedia-panel-field--social-media"
                >
                    {settings.list.map((socialMedia, index) => (
                        <div
                            key={`${socialMedia.icon}-${index}`}
                            className="socialmedia-panel-field__options__social-media"
                        >
                            <div className="socialmedia-panel-field__options__social-media__fields">
                                <label className="socialmedia-panel-field__option">
                                    <span>Icono</span>
                                    <IconPicker
                                        value={socialMedia.icon}
                                        onChange={icon =>
                                            setSettings(current => ({
                                                ...current,
                                                list: current.list.map((item, i) =>
                                                    i === index
                                                        ? { ...item, icon, title: ICON_OPTIONS.find(option => option.id === icon)?.name ?? icon }
                                                        : item
                                                )
                                            }))
                                        }
                                    />
                                </label>

                                <label className="socialmedia-panel-field__option">
                                    <span>Subtítulo</span>
                                    <input
                                        type="text"
                                        value={socialMedia.subtitle}
                                        onChange={event => {
                                            const subtitle = event.target.value;
                                            setSettings(current => ({
                                                ...current,
                                                list: current.list.map((item, i) => (i === index ? { ...item, subtitle } : item))
                                            }));
                                        }}
                                    />
                                </label>
                            </div>

                            <div className="socialmedia-panel-field__options__social-media__actions">
                                <button
                                    type="button"
                                    className="socialmedia-panel-field__options__social-media__button"
                                    onClick={() => moveSocialMedia(index, -1)}
                                    disabled={index === 0}
                                    title="Mover hacia arriba"
                                    aria-label="Mover hacia arriba"
                                >
                                    <ArrowUp size={15} />
                                </button>

                                <button
                                    type="button"
                                    className="socialmedia-panel-field__options__social-media__button"
                                    onClick={() => moveSocialMedia(index, 1)}
                                    disabled={index === settings.list.length - 1}
                                    title="Mover hacia abajo"
                                    aria-label="Mover hacia abajo"
                                >
                                    <ArrowDown size={15} />
                                </button>

                                <button
                                    type="button"
                                    className="socialmedia-panel-field__options__social-media__button socialmedia-panel-field__options__social-media__button--delete"
                                    onClick={() => removeSocialMedia(index)}
                                    title="Eliminar red social"
                                    aria-label="Eliminar red social"
                                >
                                    <Trash2 size={15} />
                                </button>
                            </div>
                        </div>
                    ))}

                    <div className="socialmedia-panel-field__options__social-media--add">
                        <button
                            type="button"
                            onClick={addSocialMedia}
                        >
                            <Plus size={16} />
                            Añadir red social
                        </button>
                    </div>
                </SocialMediaField>
            </div>
        </main>
    );
}
