// src/app/(panel)/panel/social-media/page.tsx

"use client";

import { ArrowDown, ArrowUp, Code2, Plus, Share2, Trash2 } from "lucide-react";
import Link from "next/link";

import IconPicker, { ICON_OPTIONS } from "@/components/Icons/IconPicker";
import { ColorInput, NumberField, PanelField, Switch, VisibilitySwitch } from "@/components/Panel/Fields";
import FontStyleField from "@/components/Panel/FontStyleField";
import HeaderToggle from "@/components/Panel/HeaderToggle";
import PanelPage from "@/components/Panel/PanelPage";
import PanelSection from "@/components/Panel/PanelSection";
import ResetButton from "@/components/Panel/ResetButton";
import SocialMediaPreview from "@/components/SocialMedia/SocialMediaPreview";

import useSocialMediaSettings from "@/hooks/useSocialMediaSettings";

import type { SocialMediaItem } from "@/shared/models/SocialMediaSettings";
import { MessageType } from "@/shared/socket/MessageType";

export default function SocialMediaPanel() {
    const { settings, defaults, loading, saving, change, patch, bind, setSettings } = useSocialMediaSettings({
        broadcast: MessageType.SocialMediaSettingsUpdated
    });

    const { iconStyle } = settings;

    function updateList(update: (list: SocialMediaItem[]) => SocialMediaItem[]) {
        setSettings(current => ({ ...current, list: update(current.list) }));
    }

    function updateItem(index: number, values: Partial<SocialMediaItem>) {
        updateList(list => list.map((item, i) => (i === index ? { ...item, ...values } : item)));
    }

    function moveItem(index: number, direction: -1 | 1) {
        updateList(list => {
            const target = index + direction;

            if (target < 0 || target >= list.length) {
                return list;
            }

            const next = [...list];
            [next[index], next[target]] = [next[target], next[index]];

            return next;
        });
    }

    return (
        <PanelPage
            icon={Share2}
            title="Redes Sociales"
            saving={saving}
            loading={loading}
            actions={
                <>
                    <Link
                        href="/custom/social-media"
                        className="panel-button"
                    >
                        <Code2 size={14} />
                        Código
                    </Link>

                    <HeaderToggle
                        active={settings.visible}
                        onToggle={() => change("visible", !settings.visible)}
                    />
                </>
            }
            toolbar={<SocialMediaPreview settings={settings} />}
        >
            <div className="panel-grid panel-grid--2">
                <PanelSection title="Dimensiones">
                    <NumberField
                        label="Ancho del banner"
                        unit="px"
                        min={100}
                        max={3000}
                        step={10}
                        {...bind("width")}
                    />
                </PanelSection>

                <PanelSection title="Tiempos de espera">
                    <div className="panel-grid panel-grid--2">
                        <NumberField
                            label="Tiempo de espera"
                            unit="s"
                            min={0}
                            max={200}
                            {...bind("waitTime")}
                        />

                        <NumberField
                            label="Tiempo de visualización"
                            unit="s"
                            min={0}
                            max={200}
                            {...bind("viewTime")}
                        />
                    </div>
                </PanelSection>
            </div>

            <PanelSection
                title="Iconos"
                muted={!iconStyle.visible}
                actions={
                    <>
                        <VisibilitySwitch
                            visible={iconStyle.visible}
                            onChange={visible => patch("iconStyle", { visible })}
                        />

                        <ResetButton
                            value={iconStyle.visible}
                            defaultValue={defaults.iconStyle.visible}
                            onReset={() => patch("iconStyle", { visible: defaults.iconStyle.visible })}
                        />
                    </>
                }
            >
                <div className="panel-grid panel-grid--2">
                    <NumberField
                        label="Tamaño"
                        unit="px"
                        min={0}
                        max={200}
                        {...bind("iconStyle", "size")}
                    />

                    <PanelField
                        label="Color"
                        reset={{
                            value: { useDefaultColor: iconStyle.useDefaultColor, color: iconStyle.color },
                            defaultValue: {
                                useDefaultColor: defaults.iconStyle.useDefaultColor,
                                color: defaults.iconStyle.color
                            },
                            onReset: () =>
                                patch("iconStyle", {
                                    useDefaultColor: defaults.iconStyle.useDefaultColor,
                                    color: defaults.iconStyle.color
                                })
                        }}
                    >
                        <div className="panel-inline">
                            <Switch
                                label="Color original"
                                checked={iconStyle.useDefaultColor}
                                onChange={useDefaultColor => patch("iconStyle", { useDefaultColor })}
                            />

                            <ColorInput
                                value={iconStyle.color}
                                disabled={iconStyle.useDefaultColor}
                                onChange={color => patch("iconStyle", { color })}
                            />
                        </div>
                    </PanelField>
                </div>
            </PanelSection>

            <div className="panel-grid panel-grid--2">
                <FontStyleField
                    title="Título"
                    value={settings.titleStyle}
                    defaultValue={defaults.titleStyle}
                    onChange={values => patch("titleStyle", values)}
                    colorKey="color"
                    showAlign
                    showVisibility
                />

                <FontStyleField
                    title="Subtítulo"
                    value={settings.subtitleStyle}
                    defaultValue={defaults.subtitleStyle}
                    onChange={values => patch("subtitleStyle", values)}
                    colorKey="color"
                    showAlign
                    showVisibility
                />
            </div>

            <PanelSection title="Fondo">
                <div className="panel-grid panel-grid--3">
                    <PanelField
                        label="Color"
                        reset={{
                            value: settings.backgroundColor,
                            defaultValue: defaults.backgroundColor,
                            onReset: () => change("backgroundColor", defaults.backgroundColor)
                        }}
                    >
                        <ColorInput
                            value={settings.backgroundColor}
                            onChange={value => change("backgroundColor", value)}
                        />
                    </PanelField>
                </div>
            </PanelSection>

            <PanelSection
                title="Redes Sociales"
                description="Se muestran en este orden de forma rotativa."
            >
                <ul className="panel-list">
                    {settings.list.map((item, index) => (
                        <li
                            key={`${item.icon}-${index}`}
                            className="panel-list__item"
                        >
                            <div className="panel-list__fields">
                                <PanelField label="Icono">
                                    <IconPicker
                                        value={item.icon}
                                        onChange={icon =>
                                            updateItem(index, {
                                                icon,
                                                title: ICON_OPTIONS.find(option => option.id === icon)?.name ?? icon
                                            })
                                        }
                                    />
                                </PanelField>

                                <PanelField label="Subtítulo">
                                    <input
                                        className="panel-input panel-text"
                                        type="text"
                                        value={item.subtitle}
                                        onChange={event => updateItem(index, { subtitle: event.target.value })}
                                    />
                                </PanelField>
                            </div>

                            <div className="panel-list__actions">
                                <button
                                    type="button"
                                    className="panel-button panel-button--icon"
                                    onClick={() => moveItem(index, -1)}
                                    disabled={index === 0}
                                    title="Mover hacia arriba"
                                    aria-label="Mover hacia arriba"
                                >
                                    <ArrowUp size={15} />
                                </button>

                                <button
                                    type="button"
                                    className="panel-button panel-button--icon"
                                    onClick={() => moveItem(index, 1)}
                                    disabled={index === settings.list.length - 1}
                                    title="Mover hacia abajo"
                                    aria-label="Mover hacia abajo"
                                >
                                    <ArrowDown size={15} />
                                </button>

                                <button
                                    type="button"
                                    className="panel-button panel-button--icon panel-button--danger"
                                    onClick={() => updateList(list => list.filter((_, i) => i !== index))}
                                    title="Eliminar red social"
                                    aria-label="Eliminar red social"
                                >
                                    <Trash2 size={15} />
                                </button>
                            </div>
                        </li>
                    ))}
                </ul>

                <button
                    type="button"
                    className="panel-add-button"
                    onClick={() => updateList(list => [...list, { icon: "twitch", title: "Twitch", subtitle: "Subtítulo" }])}
                >
                    <Plus size={16} />
                    Añadir red social
                </button>
            </PanelSection>
        </PanelPage>
    );
}
