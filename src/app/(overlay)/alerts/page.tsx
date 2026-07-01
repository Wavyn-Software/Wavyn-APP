"use client";

import useEvent from "@/core/events/useEvent";

export default function Alerts() {
    useEvent("follow", event => {
        console.log(event);
    });

    return <>Alerts</>;
}
