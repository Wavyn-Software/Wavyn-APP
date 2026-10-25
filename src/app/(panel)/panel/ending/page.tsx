// src/app/(panel)/panel/ending/page.tsx

"use client";

import { PowerOff } from "lucide-react";

import CustomOverlayCodePanel from "@/components/CustomOverlay/CustomOverlayCodePanel";

import useEndingSettings from "@/hooks/useEndingSettings";

import { MessageType } from "@/shared/socket/MessageType";

export default function EndingPanel() {
    const source = useEndingSettings({ broadcast: MessageType.EndingSettingsUpdated });

    return (
        <CustomOverlayCodePanel
            title="Ending"
            icon={PowerOff}
            source={source}
        />
    );
}
