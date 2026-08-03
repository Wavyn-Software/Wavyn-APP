// src/components/StreamElements/StreamElementsConnectionButton.tsx

"use client";

import OAuthConnectionButton from "@/components/OAuth/OAuthConnectionButton";

import useApplicationStatus from "@/hooks/useApplicationStatus";

import StreamElementsConnectionService from "@/server/services/StreamElementsConnectionService";

export default function StreamElementsConnectionButton() {
    const status = useApplicationStatus();

    return (
        <OAuthConnectionButton
            provider="StreamElements"
            connected={status?.streamElements.connected ?? false}
            loading={!status}
            color="#00bcd4"
            onLogin={() => StreamElementsConnectionService.login()}
            onLogout={() => StreamElementsConnectionService.logout()}
        />
    );
}
