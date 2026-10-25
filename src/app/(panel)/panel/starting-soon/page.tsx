// src/app/(panel)/panel/starting-soon/page.tsx

"use client";

import { Power } from "lucide-react";

import CustomOverlayCodePanel from "@/components/CustomOverlay/CustomOverlayCodePanel";

import useStartingSoonSettings from "@/hooks/useStartingSoonSettings";

import { MessageType } from "@/shared/socket/MessageType";

export default function StartingSoonPanel() {
    const source = useStartingSoonSettings({ broadcast: MessageType.StartingSoonSettingsUpdated });

    return (
        <CustomOverlayCodePanel
            title="Starting Soon"
            icon={Power}
            source={source}
        />
    );
}
