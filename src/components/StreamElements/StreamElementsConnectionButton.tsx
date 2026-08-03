// src/components/StreamElements/StreamElementsConnectionButton.tsx

"use client";

import { Link2, Link2Off } from "lucide-react";
import { useState } from "react";

import useApplicationStatus from "@/hooks/useApplicationStatus";

import StreamElementsConnectionModal from "./StreamElementsConnectionModal";

export default function StreamElementsConnectionButton() {
    const { status } = useApplicationStatus();

    const [open, setOpen] = useState(false);

    const connected = !!status?.streamElements.connected;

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

                <span>StreamElements</span>
            </button>

            <StreamElementsConnectionModal
                open={open}
                onClose={() => setOpen(false)}
            />
        </>
    );
}
