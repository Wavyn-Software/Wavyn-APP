// src/components/Polls/PollsOverlayPanel.tsx

import ReconnectButton from "@/components/Layout/ReconnectButton";
import type { LucideIcon } from "lucide-react";

import CustomCodeLink from "@/components/CustomOverlay/CustomCodeLink";
import PollsSection from "@wavyn/core/components/MultiChat/PollsSection";
import { ColorField, NumberField, OpacityField, PanelField, SwitchField } from "@wavyn/core/components/Panel/Fields";
import FontStyleField from "@/components/Panel/FontStyleField";
import HeaderToggle from "@wavyn/core/components/Panel/HeaderToggle";
import PanelPage from "@/components/Panel/PanelPage";
import PanelSection from "@wavyn/core/components/Panel/PanelSection";
import Select from "@wavyn/core/components/ui/Select";

import useApplicationStatus from "@/hooks/useApplicationStatus";
import { type FieldBinding, useOverlaySettingsOf } from "@/hooks/useOverlaySettings";
import { kickPopoutChat, kickSlug } from "@/lib/kickLinks";
import openExternal from "@/lib/openExternal";

import type { PollsOrder, PollsOverlaySettings } from "@/shared/models/PollsOverlaySettings";
import { Platform } from "@wavyn/core/shared/Platform";

type StyleKey = "titleStyle" | "optionStyle";

/** Los textos de cada panel. */
const TEXTS = {
    polls: {
        title: "Encuestas",
        overlayDescription: "Al terminar se ve el resultado unos segundos, con un efecto, y desaparece.",
        hideResults: "Ocultar los votos hasta que termine",
        order: "Orden de las opciones",
        accent: "Barras y efecto al terminar"
    },
    predictions: {
        title: "Predicciones",
        overlayDescription:
            "Al cerrarse las apuestas se ve lo apostado unos segundos y desaparece; vuelve al resolverse, con el ganador.",
        hideResults: "Ocultar lo apostado hasta cerrar las apuestas",
        order: "Orden de los resultados",
        accent: "Efecto al terminar"
    }
} as const;

const ORDER_OPTIONS = [
    { value: "original", label: "Como se creó", description: "Las opciones no se mueven." },
    {
        value: "ranking",
        label: "La más votada primero",
        description: "Se reordenan con una animación según van cambiando los votos."
    }
];

/** El orden de las opciones; solo cambia algo con más de dos. */
function OrderField({ label, value, defaultValue, onChange }: Readonly<FieldBinding<PollsOrder> & { label: string }>) {
    return (
        <PanelField
            label={label}
            description="Solo con más de dos opciones."
            reset={{ value, defaultValue, onReset: () => onChange(defaultValue) }}
        >
            <Select
                value={value}
                options={ORDER_OPTIONS}
                onChange={next => onChange(next as PollsOrder)}
            />
        </PanelField>
    );
}

interface Props {
    overlay: "polls" | "predictions";
    icon: LucideIcon;
}

/** El panel de las encuestas o de las predicciones: crearlas y gestionarlas, y los ajustes de su overlay. */
export default function PollsOverlayPanel({ overlay, icon }: Readonly<Props>) {
    const { settings, defaults, loading, saving, change, patch, bind } = useOverlaySettingsOf(overlay, {
        broadcast: true
    });

    const { status } = useApplicationStatus();
    const texts = TEXTS[overlay];

    function styleProps(key: StyleKey) {
        return {
            value: settings[key],
            defaultValue: defaults[key],
            onChange: (values: Partial<PollsOverlaySettings[StyleKey]>) => patch(key, values),
            colorKey: "color" as const
        };
    }

    return (
        <PanelPage
            icon={icon}
            title={texts.title}
            saving={saving}
            loading={loading}
            actions={
                <>
                    <CustomCodeLink overlay={overlay} />

                    <HeaderToggle
                        active={settings.visible}
                        onToggle={() => change("visible", !settings.visible)}
                    />
                </>
            }
        >
            <PollsSection
                only={overlay === "polls" ? "poll" : "prediction"}
                kickLink={kickPopoutChat(kickSlug(status))}
                openLink={url => void openExternal(url)}
                reconnect={reload => (
                    <ReconnectButton
                        platform={Platform.Twitch}
                        onConnected={reload}
                    />
                )}
            />

            <PanelSection
                title="Overlay"
                description={texts.overlayDescription}
            >
                <div className="panel-row">
                    <SwitchField
                        label={texts.hideResults}
                        {...bind("hideResults")}
                    />

                    <OrderField
                        label={texts.order}
                        {...bind("order")}
                    />
                </div>

                <div className="panel-row">
                    <NumberField
                        label="Ancho"
                        unit="px"
                        min={240}
                        max={1200}
                        step={10}
                        {...bind("width")}
                    />

                    <NumberField
                        label="Resultado en pantalla"
                        unit="s"
                        min={0}
                        max={300}
                        {...bind("resultSeconds")}
                    />
                </div>
            </PanelSection>

            <PanelSection title="Colores">
                <div className="panel-row">
                    <ColorField
                        label="Fondo"
                        {...bind("backgroundColor")}
                    />

                    <ColorField
                        label={texts.accent}
                        {...bind("accentColor")}
                    />
                </div>

                <OpacityField
                    label="Opacidad del fondo"
                    {...bind("backgroundOpacity")}
                />
            </PanelSection>

            <FontStyleField
                title="Pregunta"
                {...styleProps("titleStyle")}
            />

            <FontStyleField
                title="Opciones"
                description="Las opciones, con sus porcentajes."
                {...styleProps("optionStyle")}
            />
        </PanelPage>
    );
}
