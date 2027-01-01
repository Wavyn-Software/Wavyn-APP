// src/components/Polls/PollsOverlayPanel.tsx

import { t } from "@wavyn/core/i18n";
import ReconnectButton from "@/components/Layout/ReconnectButton";
import { ArrowDownWideNarrow, ListOrdered, type LucideIcon } from "lucide-react";

import CustomCodeLink from "@/components/CustomOverlay/CustomCodeLink";
import PollsSection from "@wavyn/core/components/MultiChat/PollsSection";
import { ColorField, NumberField, OpacityField, PanelField, SwitchField, TimeField } from "@wavyn/core/components/Panel/Fields";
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
import { TUTORIALS } from "@/lib/tutorials";
import { Platform } from "@wavyn/core/shared/Platform";

type StyleKey = "titleStyle" | "optionStyle";

/** Los textos de cada panel. */
const TEXTS = {
    polls: {
        get title() {
            return t("pollsSection.polls");
        },
        get overlayDescription() {
            return t("app.pollsOverlayPanel.whenItEndsTheResultIs");
        },
        get hideResults() {
            return t("app.pollsOverlayPanel.hideTheVotesUntilItEnds");
        },
        get order() {
            return t("app.pollsOverlayPanel.orderOfTheChoices");
        },
        get accent() {
            return t("app.pollsOverlayPanel.barsAndEndEffect");
        }
    },
    predictions: {
        get title() {
            return t("pollsSection.predictions");
        },
        get overlayDescription() {
            return t("app.pollsOverlayPanel.whenBettingClosesTheBetsAre");
        },
        get hideResults() {
            return t("app.pollsOverlayPanel.hideTheBetsUntilBettingCloses");
        },
        get order() {
            return t("app.pollsOverlayPanel.orderOfTheOutcomes");
        },
        get accent() {
            return t("app.pollsOverlayPanel.endEffect");
        }
    }
} as const;

const ORDER_OPTIONS = [
    {
        value: "original",
        icon: ListOrdered,
        get label() {
            return t("app.pollsOverlayPanel.asCreated");
        },
        get description() {
            return t("app.pollsOverlayPanel.theChoicesDontMove");
        }
    },
    {
        value: "ranking",
        icon: ArrowDownWideNarrow,
        get label() {
            return t("app.pollsOverlayPanel.mostVotedFirst");
        },
        get description() {
            return t("app.pollsOverlayPanel.theyAreReorderedWithAnAnimation");
        }
    }
];

/** El orden de las opciones; solo cambia algo con más de dos. */
function OrderField({ label, value, defaultValue, onChange }: Readonly<FieldBinding<PollsOrder> & { label: string }>) {
    return (
        <PanelField
            label={label}
            description={t("app.pollsOverlayPanel.onlyWithMoreThanTwoChoices")}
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
            tutorial={TUTORIALS.polls}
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
                tutorial="overlay"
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
                        label={t("app.pollsOverlayPanel.width")}
                        unit="px"
                        min={240}
                        max={1200}
                        step={10}
                        {...bind("width")}
                    />

                    <TimeField
                        label={t("app.pollsOverlayPanel.resultOnScreen")}
                        min={0}
                        max={300}
                        {...bind("resultSeconds")}
                    />
                </div>
            </PanelSection>

            <PanelSection title={t("app.pollsOverlayPanel.colors")}>
                <div className="panel-row">
                    <ColorField
                        label={t("app.pollsOverlayPanel.background")}
                        {...bind("backgroundColor")}
                    />

                    <ColorField
                        label={texts.accent}
                        {...bind("accentColor")}
                    />
                </div>

                <OpacityField
                    label={t("app.pollsOverlayPanel.backgroundOpacity")}
                    {...bind("backgroundOpacity")}
                />
            </PanelSection>

            <FontStyleField
                title={t("pollsSection.question")}
                {...styleProps("titleStyle")}
            />

            <FontStyleField
                title={t("app.pollsOverlayPanel.choices")}
                description={t("app.pollsOverlayPanel.theChoicesWithTheirPercentages")}
                {...styleProps("optionStyle")}
            />
        </PanelPage>
    );
}
