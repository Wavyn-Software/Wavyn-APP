// src/components/Alerts/Alert.tsx

"use client";

import { motion } from "framer-motion";
import { useEffect, useState } from "react";

import useFont from "@/hooks/useFont";

import type { AlertView } from "@/shared/models/AlertView";

import { resolveAlertAssetUrl } from "./resolveAlertAssetUrl";

interface Props {
    alert: AlertView;

    playAudio?: boolean;
}

function resolvePluralText(text: string, isPlural: boolean) {
    return text.replace(/\[([^|\]]*)\|([^\]]*)\]/g, (_, singular: string, plural: string) => (isPlural ? plural : singular));
}

export default function Alert({ alert, playAudio = true }: Readonly<Props>) {
    const visual = alert.visual;

    const [imageError, setImageError] = useState(false);

    useFont({
        id: visual.titleStyle.fontId,
        family: visual.titleStyle.fontFamily
    });

    useFont({
        id: visual.messageStyle.fontId,
        family: visual.messageStyle.fontFamily
    });

    useEffect(() => {
        setImageError(false);
    }, [alert.image]);

    useEffect(() => {
        if (!playAudio) {
            return;
        }

        const soundUrl = resolveAlertAssetUrl(alert.sound, "audio");

        if (!soundUrl) {
            return;
        }

        const audio = new Audio(soundUrl);

        audio.currentTime = 0;

        void audio.play().catch(() => undefined);

        return () => {
            audio.pause();
            audio.src = "";
        };
    }, [alert.id, alert.sound, playAudio]);

    const iconMap: Record<string, string> = {
        follow: "❤️",
        subscribe: "⭐",
        "subscribe-gifted": "🎁",
        "subscribe-prime": "👑",
        raid: "👥",
        donation: "💶",
        cheer: "💎"
    };

    const icon = iconMap[alert.type] ?? "✨";

    const pluralValue =
        Number(alert.payload?.count ?? 0) ||
        Number(alert.payload?.months ?? 0) ||
        Number(alert.payload?.viewers ?? 0) ||
        Number(alert.payload?.bits ?? 0);

    const isPlural = pluralValue > 1;

    const alertTitle = resolvePluralText(alert.title, isPlural);
    const alertMessage = resolvePluralText(alert.message, isPlural);

    const imageUrl = alert.image ? resolveAlertAssetUrl(alert.image, "image") : null;

    const hasImage = Boolean(imageUrl);

    useEffect(() => {
        setImageError(false);
    }, [imageUrl]);

    const showImage = visual.imageStyle.visible && hasImage && !imageError;

    console.log({
        "alert.image": alert.image,
        imageUrl,
        "visual.imageStyle.visible": visual.imageStyle.visible,
        imageError,
        showImage: visual.imageStyle.visible && Boolean(imageUrl)
    });

    return (
        <motion.div
            className="alert"
            initial={{ opacity: 0, y: 32, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -32, scale: 0.96 }}
            transition={{
                duration: 0.28,
                ease: "easeOut"
            }}
            style={{
                maxWidth: visual.maxWidth,
                maxHeight: visual.maxHeight
            }}
        >
            {visual.imageStyle.visible && (
                <div
                    className="alert__media"
                    style={{
                        justifyContent:
                            visual.imageStyle.align === "left"
                                ? "flex-start"
                                : visual.imageStyle.align === "right"
                                  ? "flex-end"
                                  : "center"
                    }}
                >
                    {showImage ? (
                        <img
                            className="alert__image"
                            src={imageUrl!}
                            alt=""
                            style={{
                                display: visual.imageStyle.visible ? "block" : "none",
                                maxWidth: visual.imageStyle.maxWidth,
                                maxHeight: visual.imageStyle.maxHeight
                            }}
                            onLoad={() => {
                                console.log("Alert image loaded:", imageUrl);
                            }}
                            onError={() => {
                                console.log("Alert image failed:", imageUrl);
                                setImageError(true);
                            }}
                        />
                    ) : (
                        <div className="alert__icon">{icon}</div>
                    )}
                </div>
            )}

            <div
                className="alert__content"
                style={{
                    background: visual.backgroundColor
                }}
            >
                {visual.titleStyle.visible && (
                    <h2
                        style={{
                            fontFamily: visual.titleStyle.fontFamily,
                            fontSize: `${visual.titleStyle.fontSize}px`,
                            fontWeight: visual.titleStyle.fontWeight,
                            color: visual.titleStyle.color,
                            textAlign: visual.titleStyle.align
                        }}
                    >
                        {alertTitle}
                    </h2>
                )}

                {visual.messageStyle.visible && (
                    <p
                        style={{
                            fontFamily: visual.messageStyle.fontFamily,
                            fontSize: `${visual.messageStyle.fontSize}px`,
                            fontWeight: visual.messageStyle.fontWeight,
                            color: visual.messageStyle.color,
                            textAlign: visual.messageStyle.align
                        }}
                    >
                        {alertMessage}
                    </p>
                )}
            </div>
        </motion.div>
    );
}
