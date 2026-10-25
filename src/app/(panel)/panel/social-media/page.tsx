// src/app/(panel)/panel/social-media/page.tsx

"use client";

import { ArrowDown, ArrowUp, Code2, GripVertical, Plus, Share2, Trash2 } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import IconPicker, { ICON_OPTIONS } from "@/components/Icons/IconPicker";
import { ColorInput, NumberField, PanelField, Switch, VisibilitySwitch } from "@/components/Panel/Fields";
import FontStyleField from "@/components/Panel/FontStyleField";
import HeaderToggle from "@/components/Panel/HeaderToggle";
import PanelPage from "@/components/Panel/PanelPage";
import PanelSection from "@/components/Panel/PanelSection";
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

    // Reordenación arrastrando: solo se puede arrastrar desde el asa.
    const [draggable, setDraggable] = useState<number | null>(null);
    const [dragging, setDragging] = useState<number | null>(null);
    /** Posición de inserción (0…n) donde se soltará el elemento arrastrado. */
    const [dropTarget, setDropTarget] = useState<number | null>(null);

    // También se marca la posición original (soltar ahí no lo mueve).
    const dropLine = dragging !== null && dropTarget !== null;

    function dropClass(index: number) {
        if (!dropLine) return "";
        if (dropTarget === index) return "panel-list__item--drop-before";
        if (dropTarget === settings.list.length && index === settings.list.length - 1) return "panel-list__item--drop-after";

        return "";
    }

    function moveTo(from: number, to: number) {
        updateList(list => {
            if (from === to || to < 0 || to >= list.length) {
                return list;
            }

            const next = [...list];
            const [item] = next.splice(from, 1);
            next.splice(to, 0, item);

            return next;
        });
    }

    function endDrag() {
        setDraggable(null);
        setDragging(null);
        setDropTarget(null);
    }

    function moveItem(index: number, direction: -1 | 1) {
        moveTo(index, index + direction);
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
        >
            <SocialMediaPreview settings={settings} />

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

            <PanelSection
                title="Tiempos de espera"
                description="Cada red social se muestra durante el tiempo de visualización. Tras la última, el overlay se oculta durante el tiempo de espera y vuelve a empezar."
            >
                <div className="panel-row">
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

            <PanelSection
                title="Iconos"
                muted={!iconStyle.visible}
                actions={
                    <VisibilitySwitch
                        visible={iconStyle.visible}
                        onChange={visible => patch("iconStyle", { visible })}
                    />
                }
            >
                <div className="panel-row">
                    <NumberField
                        label="Tamaño"
                        unit="px"
                        min={0}
                        max={200}
                        {...bind("iconStyle", "size")}
                    />

                    <PanelField
                        label="Color"
                        className="panel-field--wide"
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

            <PanelSection title="Fondo">
                <div className="panel-row">
                    <PanelField
                        label="Color"
                        className="panel-field--color"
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
                            className={`panel-list__item ${dragging === index ? "panel-list__item--dragging" : ""} ${dropClass(
                                index
                            )}`}
                            draggable={draggable === index}
                            onDragStart={event => {
                                event.dataTransfer.effectAllowed = "move";
                                setDragging(index);
                            }}
                            onDragOver={event => {
                                if (dragging === null) return;

                                event.preventDefault();

                                // Mitad superior: antes del elemento; mitad inferior: después.
                                const rect = event.currentTarget.getBoundingClientRect();

                                setDropTarget(event.clientY < rect.top + rect.height / 2 ? index : index + 1);
                            }}
                            onDrop={event => {
                                event.preventDefault();

                                if (dragging !== null && dropTarget !== null) {
                                    moveTo(dragging, dropTarget > dragging ? dropTarget - 1 : dropTarget);
                                }

                                endDrag();
                            }}
                            onDragEnd={endDrag}
                        >
                            <span
                                className="panel-list__handle"
                                title="Arrastra para reordenar"
                                onPointerDown={() => setDraggable(index)}
                                onPointerUp={() => setDraggable(null)}
                            >
                                <GripVertical size={15} />
                            </span>

                            <span
                                className="panel-list__index"
                                title="Posición en la rotación"
                            >
                                {index + 1}
                            </span>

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
                                    onClick={() => moveItem(index, -1)}
                                    disabled={index === 0}
                                    title="Mover hacia arriba"
                                    aria-label="Mover hacia arriba"
                                >
                                    <ArrowUp size={15} />
                                </button>

                                <button
                                    type="button"
                                    onClick={() => moveItem(index, 1)}
                                    disabled={index === settings.list.length - 1}
                                    title="Mover hacia abajo"
                                    aria-label="Mover hacia abajo"
                                >
                                    <ArrowDown size={15} />
                                </button>

                                <span className="panel-list__separator" />

                                <button
                                    type="button"
                                    className="panel-list__delete"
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
