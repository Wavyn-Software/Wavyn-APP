"use client";

import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useState } from "react";

import SocialMediaCard from "@/components/SocialMedia/SocialMediaCard";
import useEvent from "@/core/events/useEvent";
import useSocialMediaSettings from "@/hooks/useSocialMediaSettings";
import type { SocialMediaSettings } from "@/shared/models/SocialMediaSettings";
import { MessageType } from "@/shared/socket/MessageType";
import CustomOverlayRenderer from "@/components/CustomOverlay/CustomOverlayRenderer";
import { ICON_OPTIONS } from "@/components/Icons/IconPicker";

export default function SocialMediaOverlay() {
    const { settings, loading, updateFromServer } = useSocialMediaSettings();
    const [index, setIndex] = useState(0);

    useEvent<SocialMediaSettings>(MessageType.SocialMediaSettingsUpdated, updateFromServer);

    useEffect(() => {
        setIndex(0);
    }, [settings.list.length]);

    useEffect(() => {
        if (loading || !settings.visible || settings.list.length < 2) return;

        let viewTimer: number | undefined;
        const waitTimer = window.setTimeout(() => {
            viewTimer = window.setTimeout(() => {
                setIndex(current => (current + 1) % settings.list.length);
            }, Math.max(0, settings.viewTime) * 1000);
        }, Math.max(0, settings.waitTime) * 1000);

        return () => {
            window.clearTimeout(waitTimer);
            window.clearTimeout(viewTimer);
        };
    }, [index, loading, settings.list.length, settings.visible, settings.viewTime, settings.waitTime]);

    if (loading || !settings.visible || settings.list.length === 0) return null;
    const item = settings.list[index];
    const title = ICON_OPTIONS.find(option => option.id === item.icon)?.name ?? item.icon;

    return (
        <main className="socialmedia-overlay">
            <AnimatePresence mode="wait">
                <motion.div
                    key={`${item.icon}-${index}`}
                    initial={{ opacity: 0, y: 12, scale: 0.97 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -8, scale: 0.98 }}
                    transition={{ duration: 0.25 }}
                >
                    {settings.custom.isCustom ? (
                        <CustomOverlayRenderer type="social-media" settings={settings.custom} data={{ ...item, title }} />
                    ) : (
                        <SocialMediaCard item={item} settings={settings} />
                    )}
                </motion.div>
            </AnimatePresence>
        </main>
    );
}
