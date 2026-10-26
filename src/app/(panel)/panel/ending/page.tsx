// src/app/(panel)/panel/ending/page.tsx

"use client";

import { PowerOff } from "lucide-react";

import CustomOverlayCodePanel from "@/components/CustomOverlay/CustomOverlayCodePanel";

import { useOverlaySettingsOf } from "@/hooks/useOverlaySettings";

export default function EndingPanel() {
    const source = useOverlaySettingsOf("ending", { broadcast: true });

    return (
        <CustomOverlayCodePanel
            title="Ending"
            icon={PowerOff}
            source={source}
        />
    );
}
