// src/app/(overlay)/ending/page.tsx

"use client";

import EndingDefault from "@/components/Default/EndingDefault";
import CustomCodeOverlay from "@/components/Overlay/CustomCodeOverlay";

import useEndingSettings from "@/hooks/useEndingSettings";

import { MessageType } from "@/shared/socket/MessageType";

export default function EndingOverlay() {
    return (
        <CustomCodeOverlay
            source={useEndingSettings()}
            settingsUpdatedType={MessageType.EndingSettingsUpdated}
            className="ending-overlay"
            name="Ending"
            fallback={<EndingDefault />}
        />
    );
}
