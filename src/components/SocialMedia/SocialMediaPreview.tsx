"use client";

import SocialMediaCard from "./SocialMediaCard";
import type { SocialMediaSettings } from "@/shared/models/SocialMediaSettings";
import CustomOverlayRenderer from "@/components/CustomOverlay/CustomOverlayRenderer";
import { ICON_OPTIONS } from "@/components/Icons/IconPicker";

export default function SocialMediaPreview({ settings }: Readonly<{ settings: SocialMediaSettings }>) {
    const item = settings.list[0] ?? { icon: "twitch" as const, title: "Twitch", subtitle: "tu_usuario" };
    const title = ICON_OPTIONS.find(option => option.id === item.icon)?.name ?? item.icon;

    return (
        <section className="socialmedia-preview">
            <div className="socialmedia-preview__header">
                <span>Vista previa del overlay</span>
                <span className="socialmedia-preview__hint">Fija mientras configuras</span>
            </div>
            <div className="socialmedia-preview__canvas">
                {settings.custom.isCustom ? (
                    <CustomOverlayRenderer type="social-media" settings={settings.custom} data={{ ...item, title }} />
                ) : (
                    <SocialMediaCard item={item} settings={settings} />
                )}
            </div>
        </section>
    );
}
