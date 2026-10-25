// src/app/(overlay)/starting-soon/page.tsx

"use client";

import StartingSoonDefault from "@/components/Default/StatingSoonDefault";
import CustomCodeOverlay from "@/components/Overlay/CustomCodeOverlay";

import useStartingSoonSettings from "@/hooks/useStartingSoonSettings";

import { MessageType } from "@/shared/socket/MessageType";

export default function StartingSoonOverlay() {
    return (
        <CustomCodeOverlay
            source={useStartingSoonSettings()}
            settingsUpdatedType={MessageType.StartingSoonSettingsUpdated}
            className="starting-soon-overlay"
            name="StartingSoon"
            fallback={<StartingSoonDefault />}
        />
    );
}
