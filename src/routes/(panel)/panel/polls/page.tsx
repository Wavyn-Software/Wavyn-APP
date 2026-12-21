// src/routes/(panel)/panel/polls/page.tsx

import { Vote } from "lucide-react";

import { ColorField, NumberField, OpacityField, SwitchField } from "@/components/Panel/Fields";
import FontStyleField from "@/components/Panel/FontStyleField";
import HeaderToggle from "@/components/Panel/HeaderToggle";
import PanelPage from "@/components/Panel/PanelPage";
import PanelSection from "@/components/Panel/PanelSection";
import PollsSection from "@/components/MultiChat/PollsSection";

import useApplicationStatus from "@/hooks/useApplicationStatus";
import { useOverlaySettingsOf } from "@/hooks/useOverlaySettings";
import { kickPopoutChat, kickSlug } from "@/lib/kickLinks";
import openExternal from "@/lib/openExternal";

import type { PollsOverlaySettings } from "@/shared/models/PollsOverlaySettings";
import CustomCodeLink from "@/components/CustomOverlay/CustomCodeLink";

type StyleKey = "titleStyle" | "optionStyle";

/** Encuestas y predicciones: crearlas y gestionarlas, y los ajustes de su overlay. */
export default function PollsPanel() {
    const { settings, defaults, loading, saving, change, patch, bind } = useOverlaySettingsOf("polls", {
        broadcast: true
    });

    const { status } = useApplicationStatus();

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
            icon={Vote}
            title="Encuestas y predicciones"
            saving={saving}
            loading={loading}
            actions={
                <>
                    <CustomCodeLink overlay="polls" />

                    <HeaderToggle
                        active={settings.visible}
                        onToggle={() => change("visible", !settings.visible)}
                    />
                </>
            }
        >
            <PollsSection
                kickLink={kickPopoutChat(kickSlug(status))}
                openLink={url => void openExternal(url)}
            />

            <PanelSection
                title="Overlay"
                description="Qué se muestra y cuánto se queda el resultado al terminar."
            >
                <div className="panel-row">
                    <SwitchField
                        label="Mostrar la encuesta"
                        {...bind("showPoll")}
                    />

                    <SwitchField
                        label="Mostrar la predicción"
                        {...bind("showPrediction")}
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
                        label="Barras de la encuesta"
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
