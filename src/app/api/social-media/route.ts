// src/app/api/social-media/route.ts

import createSettingsRoute from "@/server/http/createSettingsRoute";

import { DEFAULT_SOCIAL_MEDIA_SETTINGS, type SocialMediaStyle } from "@/shared/models/SocialMediaSettings";

import { SettingsKey } from "@/shared/settings/SettingsKey";

/**
 * Migra los valores de versiones antiguas del overlay.
 */
function migrateTextStyle(style: SocialMediaStyle, legacyFontSize: number, fontSize: number): SocialMediaStyle {
    return {
        ...style,
        fontId: style.fontId === "default" ? "" : style.fontId,
        fontSize: style.fontSize === legacyFontSize ? fontSize : style.fontSize
    };
}

const route = createSettingsRoute(SettingsKey.SOCIAL_MEDIA_OVERLAY, DEFAULT_SOCIAL_MEDIA_SETTINGS, {
    normalize: settings => ({
        ...settings,
        width: settings.width === 1000 ? 500 : settings.width,
        titleStyle: migrateTextStyle(settings.titleStyle, 16, 30),
        subtitleStyle: migrateTextStyle(settings.subtitleStyle, 14, 28),
        iconStyle: {
            ...settings.iconStyle,
            size: settings.iconStyle.size === 24 ? 64 : settings.iconStyle.size
        }
    })
});

export const GET = route.GET;
export const PUT = route.PUT;
