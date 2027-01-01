// src/routes/(overlay)/event/page.tsx

import useEventCountdown from "@/hooks/useEventCountdown";
import { useOverlaySettingsOf } from "@/hooks/useOverlaySettings";

import useEvent from "@/core/events/useEvent";

import type { EventOverlaySettings } from "@/shared/models/EventOverlaySettings";
import { MessageType } from "@/shared/socket/MessageType";

import { resolveAssetUrl } from "@/lib/assetUrl";

import { formatEventCountdown, formatEventDate } from "@/lib/eventFormatters";
import { useFontStyles } from "@/hooks/useFont";
import CustomOverlayRenderer from "@/components/CustomOverlay/CustomOverlayRenderer";

export default function EventOverlay() {
    const { settings, loading, updateFromServer } = useOverlaySettingsOf("event");

    useFontStyles([
        settings.titleStyle,
        settings.subtitleStyle,
        settings.dateStyle,
        settings.timeStyle,
        settings.countdownStyle,
        settings.hashtagStyle
    ]);

    useEvent<EventOverlaySettings>(
        MessageType.EventSettingsUpdated,

        updatedSettings => {
            updateFromServer(updatedSettings);
        }
    );

    const countdown = useEventCountdown(
        settings.date,

        settings.time
    );

    if (loading || !settings.visible) {
        return null;
    }

    const remaining = formatEventCountdown(countdown);

    const imageAssetUrl = settings.image ? resolveAssetUrl(settings.image, "image") : null;
    const imageUrl = settings.imageUrl || imageAssetUrl || null;
    const isGifImage = imageUrl ? /\.gif(?:$|[?#])/i.test(imageUrl) : false;

    if (settings.custom.isCustom) {
        return (
            <main className="event-overlay">
                <CustomOverlayRenderer
                    type="event"
                    settings={settings.custom}
                    live
                    data={{
                        title: settings.title,
                        subtitle: settings.subtitle,
                        hashtag: settings.hashtag,
                        imageUrl: settings.imageVisible ? imageUrl : null,
                        date: settings.date,
                        dateText: settings.date ? formatEventDate(settings.date, settings.dateFormat) : "",
                        time: settings.time,
                        // Los nombres cortos de las variables: {{date_text}}, {{time_left}}...
                        image: settings.imageVisible ? imageUrl : null,
                        date_text: settings.date ? formatEventDate(settings.date, settings.dateFormat) : "",
                        time_left:
                            countdown.finished && settings.countdownFinishedText ? settings.countdownFinishedText : remaining,
                        ...countdown,
                        countdown: {
                            ...countdown,
                            text:
                                countdown.finished && settings.countdownFinishedText ? settings.countdownFinishedText : remaining
                        }
                    }}
                />
            </main>
        );
    }

    return (
        <main className="event-overlay">
            {settings.hashtagStyle.visible && settings.hashtag && (
                <div
                    className="event-overlay__hashtag"
                    style={{
                        fontFamily: settings.hashtagStyle.fontFamily,
                        fontSize: `${settings.hashtagStyle.fontSize}px`,
                        fontWeight: settings.hashtagStyle.fontWeight,
                        color: settings.hashtagStyle.color
                    }}
                >
                    {settings.hashtag}
                </div>
            )}
            <div className="event-overlay__content">
                {settings.imageVisible && imageUrl && (
                    <div
                        className="event-overlay__image-container"
                        style={{
                            justifyContent:
                                settings.imageAlign === "left"
                                    ? "flex-start"
                                    : settings.imageAlign === "right"
                                      ? "flex-end"
                                      : "center"
                        }}
                    >
                        <img
                            className={`event-overlay__image${isGifImage ? " event-overlay__image--gif" : ""}`}
                            src={imageUrl}
                            alt=""
                        />
                    </div>
                )}

                {settings.titleStyle.visible && settings.title && (
                    <h1
                        style={{
                            fontFamily: settings.titleStyle.fontFamily,
                            fontSize: `${settings.titleStyle.fontSize}px`,
                            fontWeight: settings.titleStyle.fontWeight,
                            color: settings.titleStyle.color,
                            textAlign: settings.titleStyle.align
                        }}
                    >
                        {settings.title}
                    </h1>
                )}

                {settings.subtitleStyle.visible && settings.subtitle && (
                    <h2
                        style={{
                            fontFamily: settings.subtitleStyle.fontFamily,
                            fontSize: `${settings.subtitleStyle.fontSize}px`,
                            fontWeight: settings.subtitleStyle.fontWeight,
                            color: settings.subtitleStyle.color,
                            textAlign: settings.subtitleStyle.align
                        }}
                    >
                        {settings.subtitle}
                    </h2>
                )}

                {settings.dateStyle.visible && settings.date && (
                    <div
                        className="event-overlay__date"
                        style={{
                            fontFamily: settings.dateStyle.fontFamily,
                            fontSize: `${settings.dateStyle.fontSize}px`,
                            fontWeight: settings.dateStyle.fontWeight,
                            color: settings.dateStyle.color,
                            textAlign: settings.dateStyle.align
                        }}
                    >
                        {formatEventDate(settings.date, settings.dateFormat)}
                    </div>
                )}

                {settings.timeStyle.visible && settings.time && (
                    <div
                        className="event-overlay__time"
                        style={{
                            fontFamily: settings.timeStyle.fontFamily,
                            fontSize: `${settings.timeStyle.fontSize}px`,
                            fontWeight: settings.timeStyle.fontWeight,
                            color: settings.timeStyle.color,
                            textAlign: settings.timeStyle.align
                        }}
                    >
                        {settings.time}
                    </div>
                )}

                {settings.countdownStyle.visible && (
                    <div
                        className={`event-overlay__countdown ${countdown.finished ? "event-overlay__countdown--finished" : ""}`}
                        style={{
                            fontFamily: settings.countdownStyle.fontFamily,
                            fontSize: `${settings.countdownStyle.fontSize}px`,
                            fontWeight: settings.countdownStyle.fontWeight,
                            color: settings.countdownStyle.color,
                            textAlign: settings.countdownStyle.align
                        }}
                    >
                        <span className="event-overlay__countdown-size">{settings.countdownFinishedText}</span>

                        <span className="event-overlay__countdown-remaining">{remaining}</span>

                        <span className="event-overlay__countdown-finished">{settings.countdownFinishedText}</span>
                    </div>
                )}
            </div>
        </main>
    );
}
