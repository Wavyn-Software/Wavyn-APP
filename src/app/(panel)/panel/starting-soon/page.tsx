// src/app/(panel)/panel/starting-soon/page.tsx

"use client";

import { Power } from "lucide-react";

import CustomOverlayCodePanel from "@/components/CustomOverlay/CustomOverlayCodePanel";

import { useOverlaySettingsOf } from "@/hooks/useOverlaySettings";

export default function StartingSoonPanel() {
    const source = useOverlaySettingsOf("starting-soon", { broadcast: true });

    return (
        <CustomOverlayCodePanel
            title="Starting Soon"
            icon={Power}
            source={source}
        />
    );
}
