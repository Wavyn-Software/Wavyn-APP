// src/hooks/useModerationWidgets.ts

"use client";

import useApplicationStatus from "@/hooks/useApplicationStatus";

export interface ModerationWidget {
    platform: string;
    url: string;
}

/**
 * Widgets de moderación de StreamElements configurados. Los overlays de chat
 * los cargan en un iframe oculto para que el widget envíe los eventos de moderación.
 */
export default function useModerationWidgets(): ModerationWidget[] {
    const { status } = useApplicationStatus();

    return [
        {
            platform: "twitch",
            url: status?.streamElements.twitch.widgetModeration?.url
        },
        {
            platform: "kick",
            url: status?.streamElements.kick.widgetModeration?.url
        },
        {
            platform: "youtube",
            url: status?.streamElements.youtube.widgetModeration?.url
        }
    ].filter((widget): widget is ModerationWidget => Boolean(widget.url));
}
