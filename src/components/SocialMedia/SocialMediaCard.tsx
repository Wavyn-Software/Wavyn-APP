"use client";

import { ICON_OPTIONS } from "@/components/Icons/IconPicker";
import SimpleIconComponent from "@/components/Icons/SimpleIconComponent";
import { useFontStyles } from "@/hooks/useFont";
import type { SocialMediaItem, SocialMediaSettings } from "@/shared/models/SocialMediaSettings";

interface Props {
    item: SocialMediaItem;
    settings: SocialMediaSettings;
}

export default function SocialMediaCard({ item, settings }: Readonly<Props>) {
    useFontStyles([settings.titleStyle, settings.subtitleStyle]);

    const iconOption = ICON_OPTIONS.find(option => option.id === item.icon);
    const icon = iconOption?.icon;
    const title = iconOption?.name ?? item.icon;
    const backgroundColor = /^#[\da-f]{6}$/i.test(settings.backgroundColor)
        ? settings.backgroundColor
        : "#000000";

    return (
        <div className="socialmedia-card" style={{ width: settings.width }}>
            {settings.iconStyle.visible && icon && (
                <div className="socialmedia-card__icon">
                    <SimpleIconComponent
                        icon={icon}
                        size={settings.iconStyle.size}
                        color={settings.iconStyle.useDefaultColor ? undefined : settings.iconStyle.color}
                    />
                </div>
            )}
            <div className="socialmedia-card__text" style={{ backgroundColor }}>
                {settings.titleStyle.visible && title && (
                    <div
                        className="socialmedia-card__title"
                        style={{
                            fontFamily: settings.titleStyle.fontFamily,
                            fontSize: `${settings.titleStyle.fontSize}px`,
                            fontWeight: settings.titleStyle.fontWeight,
                            lineHeight: 1.2,
                            color: settings.titleStyle.color,
                            textAlign: settings.titleStyle.align
                        }}
                    >
                        {title}
                    </div>
                )}
                {settings.subtitleStyle.visible && item.subtitle && (
                    <div
                        className="socialmedia-card__subtitle"
                        style={{
                            fontFamily: settings.subtitleStyle.fontFamily,
                            fontSize: `${settings.subtitleStyle.fontSize}px`,
                            fontWeight: settings.subtitleStyle.fontWeight,
                            lineHeight: 1.25,
                            color: settings.subtitleStyle.color,
                            textAlign: settings.subtitleStyle.align
                        }}
                    >
                        {item.subtitle}
                    </div>
                )}
            </div>
        </div>
    );
}
