// src/components/Panel/PlatformTabs.tsx

"use client";

import { type SimpleIcon, siKick, siTwitch, siYoutube } from "simple-icons";

import SimpleIconComponent from "@/components/Icons/SimpleIconComponent";

import { PLATFORM_LABELS, Platform } from "@/shared/platform/Platform";

const ICONS: Record<Platform, SimpleIcon> = {
    [Platform.Twitch]: siTwitch,
    [Platform.Kick]: siKick,
    [Platform.YouTube]: siYoutube
};

interface Props {
    value: Platform;
    onChange: (platform: Platform) => void;
    platforms?: readonly Platform[];
    /** Versión más baja, para barras secundarias. */
    compact?: boolean;
}

/**
 * Selector de una plataforma (Twitch, Kick, YouTube).
 */
export default function PlatformTabs({
    value,
    onChange,
    platforms = [Platform.Twitch, Platform.Kick, Platform.YouTube],
    compact = false
}: Readonly<Props>) {
    return (
        <div
            className={`panel-platforms ${compact ? "panel-platforms--compact" : ""}`}
            role="tablist"
        >
            {platforms.map(platform => (
                <button
                    key={platform}
                    type="button"
                    role="tab"
                    aria-selected={value === platform}
                    className={`panel-platform ${value === platform ? "panel-platform--active" : ""}`}
                    style={{ "--platform-color": `#${ICONS[platform].hex}` } as React.CSSProperties}
                    onClick={() => onChange(platform)}
                >
                    <SimpleIconComponent
                        icon={ICONS[platform]}
                        size={compact ? 15 : 18}
                        color="currentColor"
                    />

                    <span>{PLATFORM_LABELS[platform]}</span>
                </button>
            ))}
        </div>
    );
}
