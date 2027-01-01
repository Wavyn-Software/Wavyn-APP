// src/lib/tutorials.ts

import type { TutorialDefinition } from "@wavyn/core/components/Tutorial/steps";

/** El tutorial de cada página: qué señala cada paso y, si no está en la página, qué captura enseña. */
export const TUTORIALS = {
    home: {
        id: "app.home",
        steps: [
            {
                title: "app.tutorial.home.welcome",
                text: "app.tutorial.home.welcomeText"
            },
            {
                title: "app.tutorial.home.dashboard",
                text: "app.tutorial.home.dashboardText",
                target: 'a.home-card[href="/dashboard"]'
            },
            {
                title: "app.tutorial.home.component",
                text: "app.tutorial.home.componentText",
                target: ".home-page"
            },
            {
                title: "app.tutorial.home.links",
                text: "app.tutorial.home.linksText",
                target: ".home-page-columns"
            },
            {
                title: "app.tutorial.home.settings",
                text: "app.tutorial.home.settingsText",
                target: 'a.home-card[href="/settings"]'
            }
        ]
    },
    dashboard: {
        id: "app.dashboard",
        steps: [
            {
                title: "app.tutorial.dashboard.connections",
                text: "app.tutorial.dashboard.connectionsText",
                target: ".dashboard-connections-section"
            },
            {
                title: "app.tutorial.dashboard.moderation",
                text: "app.tutorial.dashboard.moderationText",
                target: ".dashboard-moderation"
            }
        ]
    },
    settings: {
        id: "app.settings",
        steps: [
            {
                title: "app.tutorial.settings.general",
                text: "app.tutorial.settings.generalText",
                target: '[data-tutorial="general"]'
            },
            {
                title: "app.tutorial.settings.programs",
                text: "app.tutorial.settings.programsText",
                target: '[data-tutorial="programs"]'
            },
            {
                title: "app.tutorial.settings.storage",
                text: "app.tutorial.settings.storageText",
                target: '[data-tutorial="storage"]'
            }
        ]
    },
    alerts: {
        id: "app.alerts",
        steps: [
            {
                title: "app.tutorial.alerts.test",
                text: "app.tutorial.alerts.testText",
                target: ".dashboard-actions"
            },
            {
                title: "app.tutorial.alerts.edit",
                text: "app.tutorial.alerts.editText",
                target: ".dashboard-settings"
            },
            {
                title: "app.tutorial.alerts.visual",
                text: "app.tutorial.alerts.visualText",
                target: ".dashboard-editor"
            },
            {
                title: "app.tutorial.alerts.status",
                text: "app.tutorial.alerts.statusText",
                target: ".dashboard-activity"
            },
            {
                title: "app.tutorial.alerts.code",
                text: "app.tutorial.alerts.codeText",
                target: '.panel__page-header a[href="/custom/alerts"]'
            }
        ]
    },
    activity: {
        id: "app.activity",
        steps: [
            {
                title: "app.tutorial.activity.feed",
                text: "app.tutorial.activity.feedText",
                target: ".activity-feed__list",
                image: "activity"
            },
            {
                title: "app.tutorial.activity.filters",
                text: "app.tutorial.activity.filtersText",
                target: ".activity-feed__toolbar"
            },
            {
                title: "app.tutorial.activity.pause",
                text: "app.tutorial.activity.pauseText",
                target: ".panel__page-header .panel-toggle"
            }
        ]
    },
    moderation: {
        id: "app.moderation",
        steps: [
            {
                title: "app.tutorial.moderation.log",
                text: "app.tutorial.moderation.logText",
                target: ".activity-feed__list",
                image: "moderation"
            },
            {
                title: "app.tutorial.moderation.filters",
                text: "app.tutorial.moderation.filtersText",
                target: ".activity-feed__toolbar"
            },
            {
                title: "app.tutorial.moderation.tools",
                text: "app.tutorial.moderation.toolsText",
                target: ".panel__page-header .panel-toggle"
            }
        ]
    },
    multiChat: {
        id: "app.multiChat",
        steps: [
            {
                title: "app.tutorial.multiChat.chat",
                text: "app.tutorial.multiChat.chatText",
                target: ".multi-chat-panel__message",
                image: "multi-chat"
            },
            {
                title: "app.tutorial.multiChat.composer",
                text: "app.tutorial.multiChat.composerText",
                target: ".multi-chat-panel__composer"
            },
            {
                title: "app.tutorial.multiChat.header",
                text: "app.tutorial.multiChat.headerText",
                target: ".panel__page-header .page-header__actions"
            }
        ]
    },
    chat: {
        id: "app.chat",
        steps: [
            {
                title: "app.tutorial.chat.connections",
                text: "app.tutorial.chat.connectionsText",
                target: '[data-tutorial="connections"]'
            },
            {
                title: "app.tutorial.chat.platforms",
                text: "app.tutorial.chat.platformsText",
                target: '[data-tutorial="platforms"]'
            },
            {
                title: "app.tutorial.chat.appearance",
                text: "app.tutorial.chat.appearanceText",
                target: '[data-tutorial="appearance"]'
            },
            {
                title: "app.tutorial.chat.filters",
                text: "app.tutorial.chat.filtersText",
                target: '[data-tutorial="filters"]'
            },
            {
                title: "app.tutorial.chat.code",
                text: "app.tutorial.chat.codeText",
                target: '[data-tutorial="code"]'
            }
        ]
    },
    polls: {
        id: "app.polls",
        steps: [
            {
                title: "app.tutorial.polls.create",
                text: "app.tutorial.polls.createText",
                target: '[data-tutorial="polls"]'
            },
            {
                title: "app.tutorial.polls.overlay",
                text: "app.tutorial.polls.overlayText",
                target: '[data-tutorial="overlay"]'
            },
            {
                title: "app.tutorial.polls.visible",
                text: "app.tutorial.polls.visibleText",
                target: ".panel__page-header .panel-toggle"
            }
        ]
    },
    event: {
        id: "app.event",
        steps: [
            {
                title: "app.tutorial.event.content",
                text: "app.tutorial.event.contentText",
                target: '[data-tutorial="content"]'
            },
            {
                title: "app.tutorial.event.countdown",
                text: "app.tutorial.event.countdownText",
                target: '[data-tutorial="countdown"]'
            },
            {
                title: "app.tutorial.event.visible",
                text: "app.tutorial.event.visibleText",
                target: ".panel__page-header .panel-toggle"
            }
        ]
    },
    timers: {
        id: "app.timers",
        steps: [
            {
                title: "app.tutorial.timers.add",
                text: "app.tutorial.timers.addText",
                target: '[data-tutorial="add"]'
            },
            {
                title: "app.tutorial.timers.list",
                text: "app.tutorial.timers.listText",
                target: '[data-tutorial="list"]'
            },
            {
                title: "app.tutorial.timers.obs",
                text: "app.tutorial.timers.obsText",
                target: '[data-tutorial="obs"]'
            }
        ]
    },
    tts: {
        id: "app.tts",
        steps: [
            {
                title: "app.tutorial.tts.voice",
                text: "app.tutorial.tts.voiceText",
                target: '[data-tutorial="voice"]'
            },
            {
                title: "app.tutorial.tts.chat",
                text: "app.tutorial.tts.chatText",
                target: '[data-tutorial="chat"]'
            },
            {
                title: "app.tutorial.tts.obs",
                text: "app.tutorial.tts.obsText",
                target: '[data-tutorial="obs"]'
            }
        ]
    },
    social: {
        id: "app.social",
        steps: [
            {
                title: "app.tutorial.social.preview",
                text: "app.tutorial.social.previewText",
                target: ".socialmedia-preview"
            },
            {
                title: "app.tutorial.social.times",
                text: "app.tutorial.social.timesText",
                target: '[data-tutorial="times"]'
            },
            {
                title: "app.tutorial.social.list",
                text: "app.tutorial.social.listText",
                target: '[data-tutorial="list"]'
            },
            {
                title: "app.tutorial.social.visible",
                text: "app.tutorial.social.visibleText",
                target: ".panel__page-header .panel-toggle"
            }
        ]
    },
    code: {
        id: "app.code",
        steps: [
            {
                title: "app.tutorial.code.design",
                text: "app.tutorial.code.designText",
                target: '[data-tutorial="design"]'
            },
            {
                title: "app.tutorial.code.editor",
                text: "app.tutorial.code.editorText",
                target: '[data-tutorial="editor"]',
                image: "code-editor"
            },
            {
                title: "app.tutorial.code.data",
                text: "app.tutorial.code.dataText",
                target: '[data-tutorial="data"]'
            }
        ]
    }
} satisfies Record<string, TutorialDefinition>;
