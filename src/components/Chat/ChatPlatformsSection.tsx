// src/components/Chat/ChatPlatformsSection.tsx

"use client";

import { CHAT_PLATFORMS, platformColorStyle } from "@/components/Chat/platforms";
import SimpleIconComponent from "@/components/Icons/SimpleIconComponent";
import PanelSection from "@/components/Panel/PanelSection";

import type { ChatPlatformKey } from "@/lib/chat/fragments";

interface Props {
    value: Record<ChatPlatformKey, boolean>;
    onChange: (value: Record<ChatPlatformKey, boolean>) => void;
}

export default function ChatPlatformsSection({ value, onChange }: Readonly<Props>) {
    return (
        <PanelSection
            title="Plataformas"
            description="Selecciona las plataformas que aparecerán en el chat."
        >
            <div className="panel-platforms">
                {CHAT_PLATFORMS.map(({ key, icon, color }) => (
                    <button
                        key={key}
                        type="button"
                        className={`panel-platform ${value[key] ? "panel-platform--active" : ""}`}
                        style={platformColorStyle(color)}
                        aria-pressed={value[key]}
                        onClick={() => onChange({ ...value, [key]: !value[key] })}
                    >
                        <SimpleIconComponent
                            icon={icon}
                            size={20}
                            color="currentColor"
                        />

                        <span>{key}</span>
                    </button>
                ))}
            </div>
        </PanelSection>
    );
}
