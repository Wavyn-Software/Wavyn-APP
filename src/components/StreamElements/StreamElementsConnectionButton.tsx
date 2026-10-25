// src/components/StreamElements/StreamElementsConnectionButton.tsx

"use client";

import { Link2, Link2Off } from "lucide-react";
import { useState } from "react";
import type { SimpleIcon } from "simple-icons";

import SimpleIconComponent from "@/components/Icons/SimpleIconComponent";

import { PLATFORM_LABELS, type Platform } from "@/shared/platform/Platform";

import useApplicationStatus from "@/hooks/useApplicationStatus";

import StreamElementsConnectionModal from "./StreamElementsConnectionModal";

interface Props {
    platform: Platform;
    icon?: SimpleIcon;
}

export default function StreamElementsConnectionButton({ platform, icon }: Readonly<Props>) {
    const { status } = useApplicationStatus();

    const [open, setOpen] = useState(false);

    const platformStatus = status?.streamElements[platform];

    const connected = !!platformStatus?.connected;
    const realtime = !!platformStatus?.realtime.connected;
    const label = PLATFORM_LABELS[platform];

    return (
        <>
            <button
                type="button"
                className={`connection-chip ${connected ? "connection-chip--connected" : ""}`}
                title={`${label}: ${connected ? "cuenta conectada" : "sin conectar"} · Realtime ${realtime ? "activo" : "inactivo"}`}
                onClick={() => setOpen(true)}
            >
                {icon && (
                    <SimpleIconComponent
                        icon={icon}
                        size={15}
                    />
                )}

                <span>{label}</span>

                <span className="connection-chip__dots">
                    <span className={`status-dot ${connected ? "status-dot--online" : ""}`} />
                    <span className={`status-dot status-dot--small ${realtime ? "status-dot--online" : ""}`} />
                </span>

                {connected ? <Link2 size={14} /> : <Link2Off size={14} />}
            </button>

            <StreamElementsConnectionModal
                platform={platform}
                open={open}
                onClose={() => setOpen(false)}
            />
        </>
    );
}
