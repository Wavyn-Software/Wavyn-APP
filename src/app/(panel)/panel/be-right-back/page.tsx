// src/app/(panel)/panel/be-right-back/page.tsx

"use client";

import { SkipBack } from "lucide-react";

import CustomOverlayCodePanel from "@/components/CustomOverlay/CustomOverlayCodePanel";

import { useOverlaySettingsOf } from "@/hooks/useOverlaySettings";

export default function BeRightBackPanel() {
    const source = useOverlaySettingsOf("be-right-back", { broadcast: true });

    return (
        <CustomOverlayCodePanel
            title="Be Right Back"
            icon={SkipBack}
            source={source}
        />
    );
}
