// src/lib/customSocialData.ts

import { ICON_OPTIONS } from "@/components/Icons/IconPicker";
import type { SocialMediaItem, SocialMediaSettings } from "@/shared/models/SocialMediaSettings";

/**
 * Los datos de una red para el código personalizado: la red, `title` (su nombre), `logo` (el SVG, del color del
 * texto), `color` (el de la marca) y qué puesto ocupa en la rotación.
 */
export function customSocialData(
    item: SocialMediaItem,
    { list, viewTime }: SocialMediaSettings,
    index: number
): Record<string, unknown> {
    const option = ICON_OPTIONS.find(({ id }) => id === item.icon);

    const logo = option ? `<svg class="logo" viewBox="0 0 24 24" fill="currentColor"><path d="${option.icon.path}"/></svg>` : "";

    return {
        ...item,
        title: option?.name ?? item.icon,
        logo,
        logoHtml: logo,
        color: option ? `#${option.icon.hex}` : "",
        position: index + 1,
        count: Math.max(1, list.length),
        duration: Math.max(0, viewTime) * 1000
    };
}
