// src/app/(overlay)/be-right-back/page.tsx

"use client";

import BeRightBackDefault from "@/components/DefaultOverlays/BeRightBackDefault";
import CustomCodeOverlay from "@/components/CustomOverlay/CustomCodeOverlay";

import { useOverlaySettingsOf } from "@/hooks/useOverlaySettings";

import { MessageType } from "@/shared/socket/MessageType";

export default function BeRightBackOverlay() {
    return (
        <CustomCodeOverlay
            source={useOverlaySettingsOf("be-right-back")}
            settingsUpdatedType={MessageType.BeRightBackSettingsUpdated}
            className="be-right-back-overlay"
            name="BeRightBack"
            fallback={<BeRightBackDefault />}
        />
    );
}
