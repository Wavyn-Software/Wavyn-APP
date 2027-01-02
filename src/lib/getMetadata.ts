// src/lib/getMetadata.ts

import { t } from "@wavyn/core/i18n";

interface AppMetadata {
    title: string;
    description: string;
}

const APP_NAME = "Wavyn - APP";

const DEFAULT_METADATA: AppMetadata = {
    title: APP_NAME,
    get description() {
        return t("app.getMetadata.applicationControlCenter");
    }
};

const notFound = (): [title: string, description: string] => [t("app.notFoundPage.pageNotFound"), ""];

/**
 * Nombre de cada sección configurable: se usa en sus rutas /panel y /config.
 */
const getSectionNames = (): Record<string, string> => ({
    alerts: t("app.getMetadata.alerts"),
    "activity-feed": t("app.getMetadata.activityFeed"),
    "multi-chat": "Multi Chat",
    moderation: t("app.chatConnectionSection.moderation"),
    chat: "Chat",
    "wa-chat": "WA - Chat",
    "lineal-chat": "Lineal Chat",
    "vertical-chat": "Vertical Chat",
    "social-media": t("app.overlayRegistry.socialMedia"),
    polls: t("pollsSection.polls"),
    predictions: t("pollsSection.predictions"),
    event: t("app.connectionsOverview.events"),
    timers: t("app.overlayRegistry.timers"),
    tts: t("app.overlayRegistry.tts"),
    "starting-soon": "Starting Soon",
    "be-right-back": "Be Right Back",
    ending: "Ending"
});

/**
 * Título (sin el nombre de la aplicación) y descripción de cada ruta.
 */
const getPages = (): Record<string, [title: string, description: string]> => ({
    "/dashboard": ["Dashboard", t("app.getMetadata.setUpTestAndMonitorYour")],
    "/settings": [t("app.getMetadata.settings"), t("app.getMetadata.setHowTheApplicationBehaves")],
    "/update": [t("app.getMetadata.update"), t("app.getMetadata.updateTheApplicationToTheLatest")],
    "/changelog": ["Changelog", t("app.getMetadata.changeHistoryOfTheApplication")],
    "/controls": [t("app.controlsPage.title"), t("app.controlsPage.subtitle")],

    // Overlays
    "/alerts": [t("app.getMetadata.alerts"), t("app.getMetadata.streamAlertSystem")],
    "/chat": ["Chat", t("app.getMetadata.mainStreamChat")],
    "/wa-chat": ["WA - Chat", t("app.getMetadata.whatsappStyleChatForTheStream")],
    "/lineal-chat": ["Lineal Chat", t("app.getMetadata.horizontalChatForTheStream")],
    "/vertical-chat": ["Vertical Chat", t("app.getMetadata.unifiedVerticalChatForTheStream")],
    "/social-media": [t("app.overlayRegistry.socialMedia"), t("app.getMetadata.socialMediaOverlayForTheStream")],
    "/polls": [t("pollsSection.polls"), t("app.getMetadata.theCurrentTwitchPoll")],
    "/predictions": [t("pollsSection.predictions"), t("app.getMetadata.theCurrentTwitchPrediction")],
    "/event": [t("app.connectionsOverview.events"), t("app.getMetadata.eventsToShowOnTheStream")],
    "/timers": [t("app.overlayRegistry.timers"), t("app.getMetadata.timersOverlayForTheStream")],
    "/tts": [t("app.overlayRegistry.tts"), t("app.getMetadata.ttsOverlayForTheStream")],
    "/starting-soon": ["Starting Soon", t("app.getMetadata.startingSoonOverlayForTheStream")],
    "/be-right-back": ["Be Right Back", t("app.getMetadata.beRightBackOverlayForThe")],
    "/ending": ["Ending", t("app.getMetadata.endingOverlayForTheStream")],

    // Código personalizado
    "/custom/alerts": [t("app.getMetadata.customAlertCode"), t("app.getMetadata.customCodeEditorForTheAlerts")],
    "/custom/social-media": [t("app.getMetadata.customSocialMediaCode"), t("app.getMetadata.customCodeEditorForTheSocial")],
    "/custom/event": [t("app.getMetadata.customEventCode"), t("app.getMetadata.customCodeEditorForTheEvent")],
    "/custom/timers": [t("app.getMetadata.customTimerCode"), t("app.getMetadata.customCodeEditorForTheTimers")],
    "/custom/polls": [t("app.getMetadata.customPollCode"), t("app.getMetadata.customCodeEditorForThePolls")],
    "/custom/predictions": [t("app.getMetadata.customPredictionCode"), t("app.getMetadata.customCodeEditorForThePredictions")],
    "/custom/chat": [t("app.getMetadata.customChatCode"), t("app.getMetadata.customCodeEditorForTheChat")],
    "/custom/wa-chat": [t("app.getMetadata.customWAChatCode"), t("app.getMetadata.customCodeEditorForTheWA")],
    "/custom/lineal-chat": [t("app.getMetadata.customLinealChatCode"), t("app.getMetadata.customCodeEditorForTheLineal")],
    "/custom/vertical-chat": [t("app.getMetadata.customVerticalChatCode"), t("app.getMetadata.customCodeEditorForTheVertical")],

    // Paneles (docks) y páginas de configuración de cada sección
    ...Object.fromEntries(
        Object.entries(getSectionNames()).flatMap(([path, name]) => [
            [`/panel/${path}`, [t("app.getMetadata.panel", { name }), ""]],
            [`/config/${path}`, [t("app.getMetadata.settings2", { name }), ""]]
        ])
    )
});

const getMetadata = (path: string): AppMetadata => {
    // "/settings/" es la misma página que "/settings".
    const route = path.replace(/\/+$/, "");

    if (!route) {
        return DEFAULT_METADATA;
    }

    const [title, description] = getPages()[route] ?? notFound();

    return { title: `${title} | ${APP_NAME}`, description };
};

export default getMetadata;
