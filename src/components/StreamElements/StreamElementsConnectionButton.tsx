// src/components/StreamElements/StreamElementsConnectionButton.tsx

"use client";

import { Link2, Link2Off } from "lucide-react";
import { useState } from "react";

import useApplicationStatus from "@/hooks/useApplicationStatus";

import StreamElementsConnectionModal from "./StreamElementsConnectionModal";

import { Platform } from "@/shared/platform/Platform";

const platforms: {
    id: Platform;
    name: string;
}[] = [
    {
        id: Platform.Twitch,
        name: "Twitch"
    },
    {
        id: Platform.Kick,
        name: "Kick"
    },
    {
        id: Platform.YouTube,
        name: "YouTube"
    }
];

export default function StreamElementsConnectionButton() {
    const { status } = useApplicationStatus();

    const [open, setOpen] = useState(false);

    const [platform, setPlatform] = useState<Platform>(Platform.Twitch);

    function openPlatform(selectedPlatform: Platform) {
        setPlatform(selectedPlatform);
        setOpen(true);
    }

    return (
        <>
            {platforms.map(item => {
                const connected = !!status?.streamElements[item.id].connected;

                return (
                    <button
                        key={item.id}
                        type="button"
                        className={`oauth-connection-button ${
                            connected ? "oauth-connection-button--disconnect" : "oauth-connection-button--connect"
                        }`}
                        onClick={() => openPlatform(item.id)}
                    >
                        {connected ? <Link2 size={16} /> : <Link2Off size={16} />}

                        <span>{item.name}</span>
                    </button>
                );
            })}

            <StreamElementsConnectionModal
                open={open}
                platform={platform}
                onClose={() => setOpen(false)}
            />
        </>
    );
}
