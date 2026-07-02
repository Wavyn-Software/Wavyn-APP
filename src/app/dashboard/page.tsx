// src/app/dashboard/page.tsx
"use client";

import useSocket from "@/core/socket/useSocket";
import useSettings from "@/hooks/useSettings";

import AlertSettings from "@/shared/settings/AlertSettings";
import { MessageType } from "@/shared/socket/MessageType";

import SettingField from "@/components/Settings/SettingField";

export default function Dashboard() {
    const socket = useSocket();

    const { settings, setSettings, save } = useSettings();

    function follow(user: string) {
        socket.send({
            type: MessageType.DashboardFollow,

            data: {
                user
            }
        });
    }

    function change(
        key: string,

        value: string
    ) {
        setSettings(current => ({
            ...current,

            [key]: value
        }));
    }

    return (
        <>
            <h1>Pruebas</h1>

            <button onClick={() => follow("Pepito")}>Pepito</button>

            <button onClick={() => follow("Juan")}>Juan</button>

            <button onClick={() => follow("Ana")}>Ana</button>

            <hr />

            <h1>Follow</h1>

            {AlertSettings.follow.map(field => {
                const key = `follow.${field.key}`;

                return (
                    <SettingField
                        key={key}
                        label={field.label}
                        type={field.type}
                        value={settings[key] ?? ""}
                        onChange={(value: string) => change(key, value)}
                    />
                );
            })}

            <button onClick={save}>Guardar</button>
        </>
    );
}
