// src/components/Chat/ChatRewardsField.tsx

import { t } from "@wavyn/core/i18n";
import { PanelField, Switch } from "@wavyn/core/components/Panel/Fields";
import { PLATFORM_LABELS, Platform } from "@wavyn/core/shared/Platform";

import useChannelRewards from "@/hooks/useChannelRewards";

interface Props {
    /** Los id de las que no se muestran. */
    hidden: readonly string[];
    onChange: (hidden: string[]) => void;
}

/** Las de una plataforma; nada si no está conectada o el canal no tiene. */
function PlatformRewards({ platform, hidden, onChange }: Readonly<Props & { platform: Platform }>) {
    const { rewards } = useChannelRewards(platform, true);
    if (rewards.length === 0) return null;

    const ids = rewards.map(({ id }) => id);
    const shown = ids.filter(id => !hidden.includes(id));

    const show = (changed: readonly string[], on: boolean) =>
        onChange([...hidden.filter(id => !changed.includes(id)), ...(on ? [] : changed)]);

    return (
        <PanelField
            label={t("app.chatRewards.title", { platform: PLATFORM_LABELS[platform] })}
            description={t("app.chatRewards.text")}
            className="reward-alerts"
        >
            <div className="reward-alerts__all">
                <button
                    type="button"
                    className="panel-button"
                    disabled={shown.length === ids.length}
                    onClick={() => show(ids, true)}
                >
                    {t("app.rewardAlerts.all")}
                </button>

                <button
                    type="button"
                    className="panel-button"
                    disabled={shown.length === 0}
                    onClick={() => show(ids, false)}
                >
                    {t("app.rewardAlerts.none")}
                </button>
            </div>

            <ul className="reward-alerts__list">
                {rewards.map(({ id, title, cost }) => (
                    <li key={id}>
                        <Switch
                            checked={shown.includes(id)}
                            label={t("app.rewards.withCost", { reward: title, cost })}
                            onChange={checked => show([id], checked)}
                        />
                    </li>
                ))}
            </ul>
        </PanelField>
    );
}

/** Qué recompensas del canal salen en el chat al reclamarlas. */
export default function ChatRewardsField(props: Readonly<Props>) {
    return (
        <div className="panel-grid panel-grid--2">
            {[Platform.Twitch, Platform.Kick].map(platform => (
                <PlatformRewards
                    key={platform}
                    platform={platform}
                    {...props}
                />
            ))}
        </div>
    );
}
