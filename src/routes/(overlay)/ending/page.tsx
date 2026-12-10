// src/routes/(overlay)/ending/page.tsx

import EndingDefault from "@/components/DefaultOverlays/EndingDefault";
import CustomCodeOverlay from "@/components/CustomOverlay/CustomCodeOverlay";

import { useOverlaySettingsOf } from "@/hooks/useOverlaySettings";

import { MessageType } from "@/shared/socket/MessageType";

export default function EndingOverlay() {
    return (
        <CustomCodeOverlay
            source={useOverlaySettingsOf("ending")}
            settingsUpdatedType={MessageType.EndingSettingsUpdated}
            className="ending-overlay"
            name="Ending"
            fallback={<EndingDefault />}
        />
    );
}
