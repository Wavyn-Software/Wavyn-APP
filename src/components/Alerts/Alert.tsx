"use client";

import { useEffect, useRef } from "react";
import { motion } from "framer-motion";

import { AlertView } from "@/shared/models/AlertView";
import { resolveAlertAssetUrl } from "./resolveAlertAssetUrl";

interface Props {
    alert: AlertView;
}

export default function Alert({ alert }: Props) {
    const audioRef = useRef<HTMLAudioElement | null>(null);

    useEffect(() => {
        if (!alert.sound) return;

        const audio = audioRef.current;

        if (!audio) return;

        audio.currentTime = 0;
        void audio.play().catch(() => undefined);
    }, [alert.sound, alert.id]);

    const soundUrl = resolveAlertAssetUrl(alert.sound, "audio");
    const visual = alert.visual ?? {};

    const iconMap: Record<string, string> = {
        follow: "❤️",
        subscribe: "⭐",
        "subscribe-gifted": "🎁",
        raid: "🚀",
        donation: "💸",
        cheer: "🎉"
    };

    const icon = iconMap[alert.type] ?? "✨";

    return (
        <motion.div
            className="alert"
            initial={{ opacity: 0, y: 32, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -32, scale: 0.96 }}
            transition={{ duration: 0.28, ease: "easeOut" }}
            style={{
                transform: `translate(${visual.positionX ?? 24}px, ${visual.positionY ?? 24}px) scale(${visual.scale ?? 1})`
            }}
        >
            <div className="alert__icon">{icon}</div>

            <div
                className="alert__content"
                style={{
                    display: "inline-block",
                    padding: "12px 16px",
                    borderRadius: 12,
                    background: visual.backgroundColor ?? "rgba(0,0,0,0.8)",
                    color: visual.textColor ?? "#ffffff",
                    textAlign: (visual.alignment ?? "left") as "left" | "center" | "right",
                    fontFamily: visual.fontFamily ?? "Arial"
                }}
            >
                <h2 style={{ fontSize: `${(visual.fontSize ?? 28) + 2}px`, margin: 0 }}>{alert.title}</h2>

                <p style={{ fontSize: `${visual.fontSize ?? 28}px`, margin: 0 }}>{alert.message}</p>
            </div>

            {soundUrl && (
                <audio
                    ref={audioRef}
                    src={soundUrl}
                    preload="auto"
                    hidden
                />
            )}
        </motion.div>
    );
}
