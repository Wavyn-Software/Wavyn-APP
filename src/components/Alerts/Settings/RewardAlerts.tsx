// src/components/Alerts/Settings/RewardAlerts.tsx

import { t } from "@wavyn/core/i18n";
import { Pencil, Plus } from "lucide-react";

import { PanelField, Switch } from "@wavyn/core/components/Panel/Fields";
import type { ChannelReward } from "@/hooks/useChannelRewards";
import { getRewardVariant, isRewardAlertOn } from "@/shared/models/AlertSettingsStorage";
import type { AlertSettingsVariant } from "@/shared/models/AlertSettingsVariant";

interface Props {
    rewards: ChannelReward[];
    general: AlertSettingsVariant;
    variants: AlertSettingsVariant[];
    onChange: (rewardIds: readonly string[], on: boolean) => void;
    /** Abre la variante de la recompensa, o la crea. */
    onCustomize: (rewardId: string) => void;
}

/** Qué recompensas del canal muestran alerta, y cuáles tienen su propia variante (imagen, sonido, textos...). */
export default function RewardAlerts({ rewards, general, variants, onChange, onCustomize }: Readonly<Props>) {
    const ids = rewards.map(reward => reward.id);
    const on = ids.filter(id => isRewardAlertOn(general, variants, id));

    return (
        <PanelField
            label={t("app.rewardAlerts.title")}
            description={t("app.rewardAlerts.text")}
            className="reward-alerts"
        >
            <div className="reward-alerts__all">
                <button
                    type="button"
                    className="panel-button"
                    disabled={on.length === ids.length}
                    onClick={() => onChange(ids, true)}
                >
                    {t("app.rewardAlerts.all")}
                </button>

                <button
                    type="button"
                    className="panel-button"
                    disabled={on.length === 0}
                    onClick={() => onChange(ids, false)}
                >
                    {t("app.rewardAlerts.none")}
                </button>
            </div>

            <ul className="reward-alerts__list">
                {rewards.map(({ id, title, cost }) => {
                    const own = Boolean(getRewardVariant(variants, id));

                    return (
                        <li key={id}>
                            <Switch
                                checked={on.includes(id)}
                                label={t("app.rewards.withCost", { reward: title, cost })}
                                onChange={checked => onChange([id], checked)}
                            />

                            <button
                                type="button"
                                className="panel-button"
                                title={own ? t("app.rewardAlerts.editText") : t("app.rewardAlerts.customizeText")}
                                onClick={() => onCustomize(id)}
                            >
                                {own ? <Pencil size={13} /> : <Plus size={13} />}
                                {own ? t("app.rewardAlerts.edit") : t("app.rewardAlerts.customize")}
                            </button>
                        </li>
                    );
                })}
            </ul>
        </PanelField>
    );
}
