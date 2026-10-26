// src/app/(overlay)/starting-soon/page.tsx

"use client";

import StartingSoonDefault from "@/components/DefaultOverlays/StartingSoonDefault";
import CustomCodeOverlay from "@/components/CustomOverlay/CustomCodeOverlay";

import { useOverlaySettingsOf } from "@/hooks/useOverlaySettings";

import { MessageType } from "@/shared/socket/MessageType";

export default function StartingSoonOverlay() {
    return (
        <CustomCodeOverlay
            source={useOverlaySettingsOf("starting-soon")}
            settingsUpdatedType={MessageType.StartingSoonSettingsUpdated}
            className="starting-soon-overlay"
            name="StartingSoon"
            fallback={<StartingSoonDefault />}
        />
    );
}
