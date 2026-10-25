// src/components/StreamElements/StreamElementsConnectionButton.tsx

"use client";

import { Link2, Link2Off } from "lucide-react";
import { useState } from "react";
import type { SimpleIcon } from "simple-icons";

import SimpleIconComponent from "@/components/Icons/SimpleIconComponent";

import { PLATFORM_LABELS, type Platform } from "@/shared/platform/Platform";

import useApplicationStatus from "@/hooks/useApplicationStatus";

import { ConnectionIndicator, getConnectionState } from "./PlatformConnectionStatus";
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
    const { account, realtime } = getConnectionState(platformStatus);
    const label = PLATFORM_LABELS[platform];

    return (
        <>
            <button
                type="button"
                className={`connection-chip ${connected ? "connection-chip--connected" : ""}`}
                title={`${label} · Cuenta: ${account.text} · Realtime: ${realtime.text}`}
                onClick={() => setOpen(true)}
            >
                {icon && (
                    <SimpleIconComponent
                        icon={icon}
                        size={15}
                    />
                )}

                <span>{label}</span>

                <span className="connection-chip__status">
                    <ConnectionIndicator
                        label="Realtime"
                        compact
                        {...realtime}
                    />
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
