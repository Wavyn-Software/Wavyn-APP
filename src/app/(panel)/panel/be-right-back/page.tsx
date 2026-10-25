// src/app/(panel)/panel/be-right-back/page.tsx

"use client";

import { SkipBack } from "lucide-react";

import CustomOverlayCodePanel from "@/components/CustomOverlay/CustomOverlayCodePanel";

import useBeRightBackSettings from "@/hooks/useBeRightBackSettings";

import { MessageType } from "@/shared/socket/MessageType";

export default function BeRightBackPanel() {
    const source = useBeRightBackSettings({ broadcast: MessageType.BeRightBackSettingsUpdated });

    return (
        <CustomOverlayCodePanel
            title="Be Right Back"
            icon={SkipBack}
            source={source}
        />
    );
}
