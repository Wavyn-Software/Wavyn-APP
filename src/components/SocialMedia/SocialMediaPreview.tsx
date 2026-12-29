import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useState } from "react";

import { t } from "@wavyn/core/i18n";
import SocialMediaCard from "@/components/SocialMedia/SocialMediaCard";
import type { SocialMediaSettings } from "@/shared/models/SocialMediaSettings";
import CustomOverlayRenderer from "@/components/CustomOverlay/CustomOverlayRenderer";
import { ICON_OPTIONS } from "@/components/Icons/IconPicker";

const FALLBACK_ITEM = {
    icon: "twitch" as const,
    title: "Twitch",
    get subtitle() {
        return t("app.createAlertDefinition.subtitle");
    }
};

/**
 * Vista previa del overlay: rota las redes sociales igual que el overlay,
 * pero sin tiempo de espera (cada una se muestra durante el tiempo de visualización).
 */
export default function SocialMediaPreview({ settings }: Readonly<{ settings: SocialMediaSettings }>) {
    const [index, setIndex] = useState(0);

    const count = settings.list.length;
    const viewTime = Math.max(1, settings.viewTime);

    useEffect(() => {
        if (count < 2) return;

        const timer = window.setInterval(() => setIndex(current => (current + 1) % count), viewTime * 1000);

        return () => window.clearInterval(timer);
    }, [count, viewTime]);

    const current = count > 0 ? index % count : 0;
    const item = settings.list[current] ?? FALLBACK_ITEM;
    const title = ICON_OPTIONS.find(option => option.id === item.icon)?.name ?? item.icon;

    return (
        <section className="socialmedia-preview">
            <div className="socialmedia-preview__header">
                <span>{t("app.socialMediaPreview.overlayPreview")}</span>
                <span className="socialmedia-preview__hint">
                    {count > 1
                        ? t("app.socialMediaPreview.changesEvery", { current: current + 1, total: count, seconds: viewTime })
                        : t("app.socialMediaPreview.itUpdatesAsYouChangeThe")}
                </span>
            </div>
            <div className="socialmedia-preview__canvas">
                <AnimatePresence mode="wait">
                    <motion.div
                        key={`${item.icon}-${current}`}
                        initial={{ opacity: 0, y: 12, scale: 0.97 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: -8, scale: 0.98 }}
                        transition={{ duration: 0.25 }}
                    >
                        {settings.custom.isCustom ? (
                            <CustomOverlayRenderer
                                type="social-media"
                                settings={settings.custom}
                                data={{ ...item, title }}
                            />
                        ) : (
                            <SocialMediaCard
                                item={item}
                                settings={settings}
                            />
                        )}
                    </motion.div>
                </AnimatePresence>
            </div>
        </section>
    );
}
