// src/components/Twitch/TwitchConnectionButton.tsx

"use client";

import OAuthConnectionButton from "@/components/OAuth/OAuthConnectionButton";

import useApplicationStatus from "@/hooks/useApplicationStatus";

import TwitchConnectionService from "@/server/modules/twitch/services/TwitchConnectionService";

export default function TwitchConnectionButton() {
    const { status } = useApplicationStatus();

    return (
        <OAuthConnectionButton
            provider="Twitch"
            connected={status?.twitch.connected ?? false}
            loading={!status}
            color="#9146ff"
            onLogin={() => TwitchConnectionService.login()}
            onLogout={() => TwitchConnectionService.logout()}
        />
    );
}
