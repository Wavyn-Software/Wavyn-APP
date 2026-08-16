// src/components/StreamElements/StreamElementsConnectionButton.tsx

"use client";

import { Link2, Link2Off } from "lucide-react";
import { useState } from "react";

import { Platform } from "@/shared/platform/Platform";

import useApplicationStatus from "@/hooks/useApplicationStatus";

import StreamElementsConnectionModal from "./StreamElementsConnectionModal";

interface Props {
    platform: Platform;
}

const getPlatformName = (platform: Platform) => {
    switch (platform) {
        case Platform.Twitch:
            return "Twitch";
        case Platform.Kick:
            return "Kick";
        case Platform.YouTube:
            return "YouTube";
        default:
            return "";
    }
};

export default function StreamElementsConnectionButton({ platform }: Readonly<Props>) {
    const { status } = useApplicationStatus();

    const [open, setOpen] = useState(false);

    const platformStatus = status?.streamElements[platform];

    const connected = !!platformStatus?.connected;

    return (
        <>
            <button
                type="button"
                className={`oauth-connection-button ${
                    connected ? "oauth-connection-button--disconnect" : "oauth-connection-button--connect"
                }`}
                onClick={() => setOpen(true)}
            >
                {connected ? <Link2 size={16} /> : <Link2Off size={16} />}

                <span>{getPlatformName(platform)}</span>
            </button>

            <StreamElementsConnectionModal
                platform={platform}
                open={open}
                onClose={() => setOpen(false)}
            />
        </>
    );
}
