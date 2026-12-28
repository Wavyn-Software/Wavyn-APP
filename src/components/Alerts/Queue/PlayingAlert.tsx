// src/components/Alerts/Queue/PlayingAlert.tsx

import { PlayCircle } from "lucide-react";

import { t } from "@wavyn/core/i18n";
import type { Alert } from "@/shared/models/Alert";

import AlertCard from "@/components/Alerts/Queue/AlertCard";

interface Props {
    alert: Alert | null;
}

export default function PlayingAlert({ alert }: Readonly<Props>) {
    return (
        <div className="alert-playing">
            <div className="alert-list-header">
                <div className="alert-list-title">
                    <PlayCircle size={17} />

                    <h2>{t("app.playingAlert.nowPlaying")}</h2>
                </div>

                <span className="alert-list-count">{alert ? 1 : 0}</span>
            </div>

            {alert ? (
                <div className="alert-list">
                    <AlertCard alert={alert} />
                </div>
            ) : (
                <div className="alert-list-empty">
                    <PlayCircle size={24} />

                    <span>{t("app.playingAlert.noAlertIsPlaying")}</span>
                </div>
            )}
        </div>
    );
}
