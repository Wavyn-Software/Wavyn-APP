// src/components/Alerts/Alert.tsx

import { motion } from "framer-motion";
import { useState } from "react";

import useAlertAudio from "@/hooks/useAlertAudio";
import useFont from "@/hooks/useFont";

import type { AlertView } from "@/shared/models/AlertView";

import { isPlural, resolvePluralText } from "@/lib/alertText";
import { resolveAssetUrl } from "@/lib/assetUrl";
import CustomOverlayRenderer from "@/components/CustomOverlay/CustomOverlayRenderer";

interface Props {
    alert: AlertView;

    playAudio?: boolean;
}

export default function Alert({ alert, playAudio = true }: Readonly<Props>) {
    const visual = alert.visual;

    const [failedImage, setFailedImage] = useState<string | null>(null);

    useAlertAudio({
        alert,

        enabled: playAudio
    });

    useFont({
        id: visual.titleStyle.fontId,
        family: visual.titleStyle.fontFamily
    });

    useFont({
        id: visual.subtitleStyle.fontId,
        family: visual.subtitleStyle.fontFamily
    });

    useFont({
        id: visual.messageStyle.fontId,
        family: visual.messageStyle.fontFamily
    });

    const iconMap: Record<string, string> = {
        follow: "❤️",
        subscribe: "⭐",
        "subscribe-gifted": "🎁",
        "subscribe-prime": "👑",
        raid: "👥",
        tip: "💶",
        cheer: "💎"
    };

    const icon = iconMap[alert.type] ?? "✨";

    const alertTitle = resolvePluralText(alert.title, isPlural(alert));
    const alertSubtitle = resolvePluralText(alert.subtitle, isPlural(alert));
    const alertMessage = alert.payload?.message ?? null;

    const imageUrl = alert.image ? resolveAssetUrl(alert.image, "image") : null;

    const hasImage = Boolean(imageUrl);

    const showImage = visual.imageStyle.visible && hasImage && failedImage !== imageUrl;

    return (
        <motion.div
            initial={{ opacity: 0, y: 32, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -32, scale: 0.96 }}
            transition={{
                duration: 0.28,
                ease: "easeOut"
            }}
            style={
                alert.custom.isCustom
                    ? undefined
                    : {
                          maxWidth: visual.maxWidth,
                          maxHeight: visual.maxHeight
                      }
            }
            className="alert-container"
        >
            {alert.custom.isCustom ? (
                <CustomOverlayRenderer
                    type="alerts"
                    settings={alert.custom}
                    data={{
                        ...alert.payload,
                        title: alertTitle,
                        subtitle: alertSubtitle,
                        message: alertMessage,
                        type: alert.type,
                        platform: alert.platform,
                        author: alert.payload?.user?.displayName ?? "",
                        username: alert.payload?.user?.username ?? "",
                        avatar: alert.payload?.user?.avatar ?? "",
                        image: imageUrl,
                        duration: alert.duration
                    }}
                />
            ) : (
                <>
                    <div className="alert">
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
                                        onError={() => {
                                            setFailedImage(imageUrl);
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

                            {visual.subtitleStyle.visible && (
                                <p
                                    style={{
                                        fontFamily: visual.subtitleStyle.fontFamily,
                                        fontSize: `${visual.subtitleStyle.fontSize}px`,
                                        fontWeight: visual.subtitleStyle.fontWeight,
                                        color: visual.subtitleStyle.color,
                                        textAlign: visual.subtitleStyle.align
                                    }}
                                >
                                    {alertSubtitle}
                                </p>
                            )}
                        </div>
                    </div>

                    {alertMessage && visual.messageStyle.visible && (
                        <span
                            className="alert__message"
                            style={{
                                maxWidth: visual.maxWidth,
                                fontFamily: visual.messageStyle.fontFamily,
                                fontSize: `${visual.messageStyle.fontSize}px`,
                                fontWeight: visual.messageStyle.fontWeight,
                                color: visual.messageStyle.color,
                                textAlign: visual.messageStyle.align
                            }}
                        >
                            {alertMessage}
                        </span>
                    )}
                </>
            )}
        </motion.div>
    );
}
