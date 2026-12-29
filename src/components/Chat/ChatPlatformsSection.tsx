// src/components/Chat/ChatPlatformsSection.tsx

import { CHAT_PLATFORMS, platformColorStyle } from "@wavyn/core/lib/chat/platforms";
import SimpleIconComponent from "@wavyn/core/components/Icons/SimpleIconComponent";
import PanelSection from "@wavyn/core/components/Panel/PanelSection";

import type { ChatPlatformKey } from "@wavyn/core/lib/chat/fragments";

import { t } from "@wavyn/core/i18n";

interface Props {
    value: Record<ChatPlatformKey, boolean>;
    onChange: (value: Record<ChatPlatformKey, boolean>) => void;
}

export default function ChatPlatformsSection({ value, onChange }: Readonly<Props>) {
    return (
        <PanelSection
            title={t("app.chatPlatformsSection.platforms")}
            tutorial="platforms"
            description={t("app.chatPlatformsSection.selectThePlatformsThatWillAppear")}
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
