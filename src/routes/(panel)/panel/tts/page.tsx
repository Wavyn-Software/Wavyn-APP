// src/routes/(panel)/panel/tts/page.tsx

import {
    AudioLines,
    Ban,
    Gem,
    type LucideIcon,
    Shield,
    ShieldCheck,
    UserCheck,
    Users,
    UserX,
    Volume2,
    VolumeX
} from "lucide-react";

import { t } from "@wavyn/core/i18n";
import { OpacityField, PanelField, SwitchField, TextField } from "@wavyn/core/components/Panel/Fields";
import HeaderToggle from "@wavyn/core/components/Panel/HeaderToggle";
import PanelSection from "@wavyn/core/components/Panel/PanelSection";
import CopyButton from "@wavyn/core/components/ui/CopyButton";
import Select from "@wavyn/core/components/ui/Select";

import PanelPage from "@/components/Panel/PanelPage";
import TtsVoiceField from "@/components/Tts/TtsVoiceField";
import UserListField from "@/components/Tts/UserListField";

import { AppConfig } from "@/config/app";
import { useOverlaySettingsOf } from "@/hooks/useOverlaySettings";
import { TUTORIALS } from "@/lib/tutorials";

import { toCommand, TTS_PERMISSIONS, type TtsPermission } from "@/shared/models/TtsSettings";

const PERMISSION_ICONS: Record<TtsPermission, LucideIcon> = {
    everyone: Users,
    "everyone-except": UserX,
    vips: Gem,
    "vips-mods": ShieldCheck,
    mods: Shield,
    only: UserCheck,
    nobody: Ban
};

/** El texto a voz: la voz, y quién puede usarlo desde el chat. */
export default function TtsPanel() {
    const { settings, defaults, loading, saving, change, bind } = useOverlaySettingsOf("tts", { broadcast: true });

    const { enabled, permission } = settings;
    const command = toCommand(settings.command);

    /** La lista del nivel elegido: quiénes no pueden, o los únicos que pueden. */
    const list = permission === "everyone-except" ? "excluded" : permission === "only" ? "allowed" : null;
    const sayText = list
        ? t("app.tts.sayList")
        : permission === "nobody" || permission === "vips"
          ? t("app.tts.sayOwner")
          : t("app.tts.sayMods");

    const permissions: Record<TtsPermission, string> = {
        everyone: t("app.tts.everyone"),
        "everyone-except": t("app.tts.everyoneExcept"),
        vips: t("app.tts.vips"),
        "vips-mods": t("app.tts.vipsMods"),
        mods: t("app.tts.mods"),
        only: t("app.tts.only"),
        nobody: t("app.tts.nobody")
    };

    return (
        <PanelPage
            icon={AudioLines}
            title={t("app.overlayRegistry.tts")}
            saving={saving}
            loading={loading}
            tutorial={TUTORIALS.tts}
            actions={
                <HeaderToggle
                    active={enabled}
                    activeIcon={Volume2}
                    inactiveIcon={VolumeX}
                    activeLabel={t("app.tts.enabled")}
                    inactiveLabel={t("app.tts.disabled")}
                    title={enabled ? t("app.tts.turnOff") : t("app.tts.turnOn")}
                    onToggle={() => change("enabled", !enabled)}
                />
            }
        >
            <PanelSection
                title={t("app.alertSettingsPanel.voice")}
                description={t("app.tts.voiceText")}
                tutorial="voice"
                actions={
                    <div data-tutorial="obs">
                        <CopyButton value={`${AppConfig.web}/tts`}>{t("app.timers.copyUrl")}</CopyButton>
                    </div>
                }
            >
                <div className="tts-fields">
                    <TtsVoiceField
                        {...bind("voice")}
                        volume={settings.volume}
                        sayAuthor={settings.sayAuthor}
                    >
                        <OpacityField
                            label={t("app.alertSettingsPanel.volume")}
                            {...bind("volume")}
                        />

                        <SwitchField
                            label={t("app.tts.author", {
                                author: `{${t("app.tts.authorName")}}`,
                                message: `{${t("app.tts.messageName")}}`
                            })}
                            {...bind("sayAuthor")}
                        />
                    </TtsVoiceField>
                </div>
            </PanelSection>

            <PanelSection
                title={t("app.tts.chat")}
                description={command === "!" ? t("app.tts.noCommand") : t("app.tts.chatText", { command })}
                tutorial="chat"
            >
                <div className="panel-row">
                    <TextField
                        label={t("app.tts.command")}
                        placeholder={defaults.command}
                        value={settings.command}
                        defaultValue={defaults.command}
                        onChange={value => change("command", toCommand(value))}
                    />

                    <PanelField
                        label={t("app.tts.who")}
                        reset={{
                            value: permission,
                            defaultValue: defaults.permission,
                            onReset: () => change("permission", defaults.permission)
                        }}
                    >
                        <Select
                            label={t("app.tts.who")}
                            value={permission}
                            options={TTS_PERMISSIONS.map(value => ({
                                value,
                                label: permissions[value],
                                icon: PERMISSION_ICONS[value]
                            }))}
                            onChange={value => change("permission", value)}
                        />
                    </PanelField>
                </div>

                {list && (
                    <UserListField
                        key={list}
                        label={list === "excluded" ? t("app.tts.excluded") : t("app.tts.allowed")}
                        emptyText={list === "excluded" ? t("app.tts.noExcluded") : t("app.tts.noAllowed")}
                        value={settings[list]}
                        onChange={value => change(list, value)}
                    />
                )}

                <small className="panel-field__description">{sayText}</small>
            </PanelSection>
        </PanelPage>
    );
}
