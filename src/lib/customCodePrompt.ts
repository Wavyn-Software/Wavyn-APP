// src/lib/customCodePrompt.ts

import { type MessageKey, t } from "@wavyn/core/i18n";
import { type Platform, PLATFORM_LABELS } from "@wavyn/core/shared/Platform";

import { SOCIAL_MEDIA_ICONS } from "@/shared/models/SocialMediaSettings";
import type { TimerDesignType } from "@/shared/models/TimersSettings";

/*
 * El texto de la página del código de cada overlay, para pegarlo en una IA: las reglas del código, todos los datos que
 * recibe (los de CustomOverlayRenderer, src/lib/custom*Data.ts y la página de cada overlay) y sus valores posibles.
 * Al cambiar los datos de un overlay hay que cambiar también aquí y en los textos `app.codePrompt.*`.
 */

interface PromptParts {
    overlay: string;
    when: string;
    /** Sin ellos, el overlay no recibe datos ni admite variables. */
    data?: string[];
}

/** Los que se explican para el JavaScript: las listas y los objetos. En el HTML están los nombres cortos. */
const SCRIPT_ONLY = /^(added|poll|prediction|badges|fragments|source|event|sections)(\.|$)/;

/** Los nombres de los datos, como se escriben en el código: `- {{title}}: ...`. */
function markVariables(data: string) {
    return data.replace(/^- ([\w.]+(?:, [\w.]+)*):/gm, (line, names: string) => {
        if (SCRIPT_ONLY.test(names)) return line;

        return `- ${names.replace(/[\w.]+/g, name => `{{${name}}}`)}:`;
    });
}

function createPrompt({ overlay, when, data }: PromptParts) {
    return [
        t("app.codePrompt.intro", { overlay }),
        t("app.codePrompt.rules"),
        when,
        ...(data ? [t("app.codePrompt.templates"), `${t("app.codePrompt.data")}\n${markVariables(data.join("\n"))}`] : []),
        t("app.codePrompt.request")
    ].join("\n\n");
}

const ALERT_DATA: Record<string, MessageKey> = {
    subscribe: "app.codePrompt.alert.subscribe",
    "subscribe-prime": "app.codePrompt.alert.subscribe",
    "subscribe-gifted": "app.codePrompt.alert.subscribe-gifted",
    raid: "app.codePrompt.alert.raid",
    tip: "app.codePrompt.alert.tip",
    cheer: "app.codePrompt.alert.cheer",
    kicks: "app.codePrompt.alert.kicks",
    redemption: "app.codePrompt.alert.redemption"
};

export function getAlertPrompt(platform: Platform, type: string, alert: string) {
    const own = ALERT_DATA[type];

    return createPrompt({
        overlay: t("app.codePrompt.alerts", { alert, platform: PLATFORM_LABELS[platform] }),
        when: t("app.codePrompt.alertsWhen"),
        data: [t("app.codePrompt.alertsData", { type, platform }), ...(own ? ["", t("app.codePrompt.alertsOnly"), t(own)] : [])]
    });
}

export function getSocialMediaPrompt() {
    return createPrompt({
        overlay: t("app.codePrompt.social"),
        when: t("app.codePrompt.socialWhen"),
        data: [t("app.codePrompt.socialData", { icons: SOCIAL_MEDIA_ICONS.map(icon => `"${icon}"`).join(", ") })]
    });
}

export function getTimerPrompt(type: TimerDesignType, name: string) {
    const extensible = type === "extensible" || type === "elapsed";
    const keys: MessageKey[] = [];

    if (type !== "clock" && type !== "until") keys.push("app.codePrompt.timersRun");
    if (type !== "clock" && type !== "stopwatch") keys.push("app.codePrompt.timersFinished");
    if (type === "countdown" || type === "pomodoro" || extensible) keys.push("app.codePrompt.timersPercent");
    if (type === "countdown" || type === "pomodoro") keys.push("app.codePrompt.timersLeft", "app.codePrompt.timersElapsed");
    if (type === "pomodoro") keys.push("app.codePrompt.timersSections");
    if (type === "until") keys.push("app.codePrompt.timersLeft");
    if (extensible) keys.push("app.codePrompt.timersBoth");
    if (type !== "clock") keys.push("app.codePrompt.timersAdded");
    if (extensible) keys.push("app.codePrompt.timersAddedEvent");

    return createPrompt({
        overlay: `${t("app.codePrompt.timers", { kind: name })} ${t(`app.codePrompt.timers.${type}`)}`,
        when: `${t("app.codePrompt.live")}\n${t("app.codePrompt.timersWhen")}`,
        data: [t("app.codePrompt.timersData", { kind: type === "elapsed" ? "extensible" : type }), ...keys.map(key => t(key))]
    });
}

export function getLivePrompt(overlay: "event" | "polls" | "predictions") {
    return createPrompt({
        overlay: t(`app.codePrompt.${overlay}`),
        when: t("app.codePrompt.live"),
        data: [t(`app.codePrompt.${overlay}Data`)]
    });
}

export function getChatPrompt(overlay: "chat" | "wa-chat" | "lineal-chat" | "vertical-chat") {
    return createPrompt({
        overlay: t(`app.codePrompt.chat.${overlay}`),
        when: t("app.codePrompt.chatWhen"),
        data: [t("app.codePrompt.chatData")]
    });
}

/** Los overlays que son solo código (Starting Soon, Be Right Back y Ending). */
export function getStaticPrompt(title: string) {
    return createPrompt({
        overlay: t("app.codePrompt.static", { title }),
        when: t("app.codePrompt.staticWhen")
    });
}
