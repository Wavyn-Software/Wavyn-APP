"use client";

import Alert from "@/components/Alerts/Alert";

import useCurrentAlert from "@/core/alerts/useCurrentAlert";

export default function Alerts() {
    const { current } = useCurrentAlert();

    if (!current) return null;

    return <Alert alert={current} />;
}
