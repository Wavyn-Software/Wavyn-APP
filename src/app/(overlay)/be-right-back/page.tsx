// src/app/(overlay)/be-right-back/page.tsx

"use client";

import BeRightBackDefault from "@/components/Default/BeRightBackDefault";
import CustomCodeOverlay from "@/components/Overlay/CustomCodeOverlay";

import useBeRightBackSettings from "@/hooks/useBeRightBackSettings";

import { MessageType } from "@/shared/socket/MessageType";

export default function BeRightBackOverlay() {
    return (
        <CustomCodeOverlay
            source={useBeRightBackSettings()}
            settingsUpdatedType={MessageType.BeRightBackSettingsUpdated}
            className="be-right-back-overlay"
            name="BeRightBack"
            fallback={<BeRightBackDefault />}
        />
    );
}
