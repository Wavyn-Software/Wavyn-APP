import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useState } from "react";

import SocialMediaCard from "@/components/SocialMedia/SocialMediaCard";
import useEvent from "@/core/events/useEvent";
import { useOverlaySettingsOf } from "@/hooks/useOverlaySettings";
import type { SocialMediaSettings } from "@/shared/models/SocialMediaSettings";
import { MessageType } from "@/shared/socket/MessageType";
import CustomOverlayRenderer from "@/components/CustomOverlay/CustomOverlayRenderer";
import { ICON_OPTIONS } from "@/components/Icons/IconPicker";

export default function SocialMediaOverlay() {
    const { settings, loading, updateFromServer } = useOverlaySettingsOf("social-media");
    const [index, setIndex] = useState(0);
    // Pausa tras la última red social (tiempo de espera) antes de la siguiente vuelta.
    const [waiting, setWaiting] = useState(false);

    useEvent<SocialMediaSettings>(MessageType.SocialMediaSettingsUpdated, updateFromServer);

    // Al añadir o quitar redes sociales, se vuelve a empezar.
    const [listLength, setListLength] = useState(settings.list.length);

    if (listLength !== settings.list.length) {
        setListLength(settings.list.length);
        setIndex(0);
        setWaiting(false);
    }

    /*
     * Cada red social se muestra durante el tiempo de visualización. Tras la
     * última, el overlay se oculta durante el tiempo de espera y vuelve a empezar.
     */
    useEffect(() => {
        if (loading || !settings.visible || settings.list.length === 0) return;

        const last = index >= settings.list.length - 1;
        const waitTime = Math.max(0, settings.waitTime);

        const timer = waiting
            ? window.setTimeout(() => {
                  setWaiting(false);
                  setIndex(0);
              }, waitTime * 1000)
            : window.setTimeout(
                  () => {
                      if (!last) {
                          setIndex(current => current + 1);
                      } else if (waitTime > 0) {
                          setWaiting(true);
                      } else if (settings.list.length > 1) {
                          setIndex(0);
                      }
                  },
                  Math.max(0, settings.viewTime) * 1000
              );

        return () => window.clearTimeout(timer);
    }, [index, waiting, loading, settings.list.length, settings.visible, settings.viewTime, settings.waitTime]);

    if (loading || !settings.visible || settings.list.length === 0) return null;
    const item = settings.list[Math.min(index, settings.list.length - 1)];
    const title = ICON_OPTIONS.find(option => option.id === item.icon)?.name ?? item.icon;

    return (
        <main className="socialmedia-overlay">
            <AnimatePresence mode="wait">
                {!waiting && (
                    <motion.div
                        key={`${item.icon}-${index}`}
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
                )}
            </AnimatePresence>
        </main>
    );
}
