"use client";

import useEvent from "@/core/events/useEvent";

import AlertEngine from "@/core/alerts/AlertEngine";

import useAlert from "@/core/alerts/useAlert";

export default function Alerts() {
    useEvent("follow", event => {
        AlertEngine.push({
            id: crypto.randomUUID(),

            type: event.type,

            title: "Nuevo Follow",

            message: event.data.user,

            duration: 4000
        });
    });

    const alert = useAlert();

    return (
        <>
            {alert && (
                <div>
                    <h1>{alert.title}</h1>

                    <p>{alert.message}</p>
                </div>
            )}
        </>
    );
}
