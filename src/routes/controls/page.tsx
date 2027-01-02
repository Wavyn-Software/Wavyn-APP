// src/routes/controls/page.tsx

import { useEffect, useState } from "react";

import { t } from "@wavyn/core/i18n";
import PageHeader from "@wavyn/core/components/Layout/PageHeader";
import CopyButton from "@wavyn/core/components/ui/CopyButton";

import ComponentList from "@/components/Controls/ComponentList";
import Programs from "@/components/Controls/Programs";
import { AppConfig } from "@/config/app";
import useEvent from "@/core/events/useEvent";
import useSocket from "@/core/socket/useSocket";
import type { Control, ControlsState } from "@/lib/controls";
import { MessageType } from "@/shared/socket/MessageType";

/** Para quien haga su propio programa: dónde se leen los estados. */
const ADDRESSES = [
    { name: "HTTP", value: `${AppConfig.web}/api/controls`, text: () => t("app.controlsPage.http") },
    { name: "WebSocket", value: AppConfig.websocket, text: () => t("app.controlsPage.webSocket") }
];

/** Controlar la aplicación desde un Stream Deck u otro programa: los plugins y las direcciones de cada componente. */
export default function ControlsPage() {
    const { connected, send } = useSocket();
    const [controls, setControls] = useState<Control[]>([]);

    // Su estado, ahora y cada vez que cambie algo
    useEffect(() => {
        if (connected) send({ type: MessageType.ControlsSubscribe, data: {} });
    }, [connected, send]);

    useEvent<ControlsState>(MessageType.ControlsState, state => setControls(state.controls));

    return (
        <main className="controls-page">
            <PageHeader
                title={t("app.controlsPage.title")}
                subtitle={t("app.controlsPage.subtitle")}
            />

            <Programs />

            <section className="controls-section">
                <h2>{t("app.routes.components")}</h2>
                <p>{t("app.controlsPage.components")}</p>

                <ComponentList controls={controls} />
            </section>

            <section className="controls-section">
                <h2>{t("app.controlsPage.state")}</h2>
                <p>{t("app.controlsPage.stateText")}</p>

                <ul className="control-urls">
                    {ADDRESSES.map(({ name, value, text }) => (
                        <li key={name}>
                            <span>{name}</span>

                            <code>
                                {value}
                                <small>{text()}</small>
                            </code>

                            <CopyButton
                                value={value}
                                label={name}
                            />
                        </li>
                    ))}
                </ul>
            </section>
        </main>
    );
}
