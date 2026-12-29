// src/routes/(panel)/panel/social-media/page.tsx

import { ArrowDown, ArrowUp, Code2, GripVertical, Plus, Share2, Trash2 } from "lucide-react";
import { Link } from "react-router";
import { useState } from "react";

import { t } from "@wavyn/core/i18n";
import IconPicker, { ICON_OPTIONS } from "@/components/Icons/IconPicker";
import { ColorInput, NumberField, PanelField, Switch, VisibilitySwitch } from "@wavyn/core/components/Panel/Fields";
import FontStyleField from "@/components/Panel/FontStyleField";
import HeaderToggle from "@wavyn/core/components/Panel/HeaderToggle";
import PanelPage from "@/components/Panel/PanelPage";
import PanelSection from "@wavyn/core/components/Panel/PanelSection";
import SocialMediaPreview from "@/components/SocialMedia/SocialMediaPreview";

import { useOverlaySettingsOf } from "@/hooks/useOverlaySettings";

import type { SocialMediaItem } from "@/shared/models/SocialMediaSettings";
import { TUTORIALS } from "@/lib/tutorials";

export default function SocialMediaPanel() {
    const { settings, defaults, loading, saving, change, patch, bind, setSettings } = useOverlaySettingsOf("social-media", {
        broadcast: true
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
            title={t("app.overlayRegistry.socialMedia")}
            saving={saving}
            loading={loading}
            tutorial={TUTORIALS.social}
            actions={
                <>
                    <Link
                        to="/custom/social-media"
                        className="panel-button"
                    >
                        <Code2 size={14} />
                        {t("app.customCodeLink.code")}
                    </Link>

                    <HeaderToggle
                        active={settings.visible}
                        onToggle={() => change("visible", !settings.visible)}
                    />
                </>
            }
        >
            <SocialMediaPreview settings={settings} />

            <PanelSection title={t("app.alertVisualEditor.dimensions")}>
                <NumberField
                    label={t("app.socialMedia.bannerWidth")}
                    unit="px"
                    min={100}
                    max={3000}
                    step={10}
                    {...bind("width")}
                />
            </PanelSection>

            <PanelSection
                title={t("app.socialMedia.waitingTimes")}
                tutorial="times"
                description={t("app.socialMedia.eachSocialNetworkIsShownFor")}
            >
                <div className="panel-row">
                    <NumberField
                        label={t("app.socialMedia.waitingTime")}
                        unit="s"
                        min={0}
                        max={200}
                        {...bind("waitTime")}
                    />

                    <NumberField
                        label={t("app.socialMedia.displayTime")}
                        unit="s"
                        min={0}
                        max={200}
                        {...bind("viewTime")}
                    />
                </div>
            </PanelSection>

            <PanelSection
                title={t("app.socialMedia.icons")}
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
                        label={t("app.multiChatTextSection.size")}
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
                                label={t("app.socialMedia.originalColor")}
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
                title={t("streamInfoSection.title")}
                value={settings.titleStyle}
                defaultValue={defaults.titleStyle}
                onChange={values => patch("titleStyle", values)}
                colorKey="color"
                showAlign
                showVisibility
            />

            <FontStyleField
                title={t("app.createAlertDefinition.subtitle")}
                value={settings.subtitleStyle}
                defaultValue={defaults.subtitleStyle}
                onChange={values => patch("subtitleStyle", values)}
                colorKey="color"
                showAlign
                showVisibility
            />

            <PanelSection title={t("app.pollsOverlayPanel.background")}>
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
                title={t("app.overlayRegistry.socialMedia")}
                description={t("app.socialMedia.theyAreShownInThisOrder")}
                tutorial="list"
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
                                title={t("app.socialMedia.dragToReorder")}
                                onPointerDown={() => setDraggable(index)}
                                onPointerUp={() => setDraggable(null)}
                            >
                                <GripVertical size={15} />
                            </span>

                            <span
                                className="panel-list__index"
                                title={t("app.socialMedia.positionInTheRotation")}
                            >
                                {index + 1}
                            </span>

                            <div className="panel-list__fields">
                                <PanelField label={t("app.socialMedia.icon")}>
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

                                <PanelField label={t("app.createAlertDefinition.subtitle")}>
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
                                    title={t("app.socialMedia.moveUp")}
                                    aria-label={t("app.socialMedia.moveUp")}
                                >
                                    <ArrowUp size={15} />
                                </button>

                                <button
                                    type="button"
                                    onClick={() => moveItem(index, 1)}
                                    disabled={index === settings.list.length - 1}
                                    title={t("app.socialMedia.moveDown")}
                                    aria-label={t("app.socialMedia.moveDown")}
                                >
                                    <ArrowDown size={15} />
                                </button>

                                <span className="panel-list__separator" />

                                <button
                                    type="button"
                                    className="panel-list__delete"
                                    onClick={() => updateList(list => list.filter((_, i) => i !== index))}
                                    title={t("app.socialMedia.deleteSocialNetwork")}
                                    aria-label={t("app.socialMedia.deleteSocialNetwork")}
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
                    onClick={() =>
                        updateList(list => [
                            ...list,
                            { icon: "twitch", title: "Twitch", subtitle: t("app.createAlertDefinition.subtitle") }
                        ])
                    }
                >
                    <Plus size={16} />
                    {t("app.socialMedia.addSocialNetwork")}
                </button>
            </PanelSection>
        </PanelPage>
    );
}
