// src/routes/page.tsx

import { t } from "@wavyn/core/i18n";
import {
    ArrowRight,
    ExternalLink,
    Eye,
    Keyboard,
    ListClock,
    Monitor,
    RotateCwClock,
    Settings,
    ShieldCheck,
    SlidersHorizontal
} from "lucide-react";

import { Link } from "react-router";

import Tutorial from "@wavyn/core/components/Tutorial/Tutorial";
import CopyButton from "@wavyn/core/components/ui/CopyButton";
import VersionBadge from "@wavyn/core/components/Update/VersionBadge";
import { AppConfig } from "@/config/app";
import { useCallback, useEffect, useState } from "react";
import { TUTORIALS } from "@/lib/tutorials";
import { compareVersions } from "@wavyn/core/lib/compareVersions";
import useEvent from "@/core/events/useEvent";
import { MessageType } from "@/shared/socket/MessageType";

interface Page {
    name: string;
    isInDevelopment?: boolean;
    description?: string;
    routes: {
        overlay?: string;
        panel?: string;
        /** Página de configuración dentro de la aplicación. */
        config?: string;
    };
    /** Sin nada que configurar: el botón abre su página dentro de la aplicación con otro texto. */
    viewOnly?: boolean;
}

const pages = [
    {
        get name() {
            return t("app.getMetadata.alerts");
        },
        isInDevelopment: false,
        get description() {
            return t("app.getMetadata.streamAlertSystem");
        },
        routes: {
            overlay: "/alerts",
            panel: "/panel/alerts",
            config: "/config/alerts"
        }
    },
    {
        get name() {
            return t("app.getMetadata.activityFeed");
        },
        isInDevelopment: false,
        get description() {
            return t("app.routes.historyOfAllTheAlertEvents");
        },
        routes: {
            panel: "/panel/activity-feed",
            config: "/config/activity-feed"
        },
        viewOnly: true
    },
    {
        get name() {
            return t("app.chatConnectionSection.moderation");
        },
        isInDevelopment: false,
        get description() {
            return t("app.routes.whoDidWhatOnTheChannel");
        },
        routes: {
            panel: "/panel/moderation",
            config: "/config/moderation"
        },
        viewOnly: true
    },
    {
        name: "Multi Chat",
        isInDevelopment: false,
        get description() {
            return t("app.routes.multipleChatManagerForTheStream");
        },
        routes: {
            panel: "/panel/multi-chat",
            config: "/config/multi-chat"
        },
        viewOnly: true
    },
    {
        name: "Chat",
        isInDevelopment: false,
        get description() {
            return t("app.getMetadata.mainStreamChat");
        },
        routes: {
            overlay: "/chat",
            panel: "/panel/chat",
            config: "/config/chat"
        }
    },
    {
        name: "Chat (WhatsApp)",
        isInDevelopment: false,
        get description() {
            return t("app.getMetadata.whatsappStyleChatForTheStream");
        },
        routes: {
            overlay: "/wa-chat",
            panel: "/panel/wa-chat",
            config: "/config/wa-chat"
        }
    },
    {
        name: "Chat (Lineal)",
        isInDevelopment: false,
        get description() {
            return t("app.getMetadata.horizontalChatForTheStream");
        },
        routes: {
            overlay: "/lineal-chat",
            panel: "/panel/lineal-chat",
            config: "/config/lineal-chat"
        }
    },
    {
        name: "Chat (Vertical)",
        isInDevelopment: false,
        get description() {
            return t("app.routes.unifiedVerticalChatWithoutModerationControls");
        },
        routes: {
            overlay: "/vertical-chat",
            panel: "/panel/vertical-chat",
            config: "/config/vertical-chat"
        }
    },
    {
        get name() {
            return t("app.overlayRegistry.socialMedia");
        },
        isInDevelopment: false,
        get description() {
            return t("app.getMetadata.socialMediaOverlayForTheStream");
        },
        routes: {
            overlay: "/social-media",
            panel: "/panel/social-media",
            config: "/config/social-media"
        }
    },
    {
        get name() {
            return t("app.connectionsOverview.events");
        },
        isInDevelopment: false,
        get description() {
            return t("app.getMetadata.eventsToShowOnTheStream");
        },
        routes: {
            overlay: "/event",
            panel: "/panel/event",
            config: "/config/event"
        }
    },
    {
        get name() {
            return t("app.overlayRegistry.timers");
        },
        isInDevelopment: false,
        get description() {
            return t("app.getMetadata.timersOverlayForTheStream");
        },
        routes: {
            overlay: "/timers",
            panel: "/panel/timers",
            config: "/config/timers"
        }
    },
    {
        get name() {
            return t("app.overlayRegistry.tts");
        },
        isInDevelopment: false,
        get description() {
            return t("app.getMetadata.ttsOverlayForTheStream");
        },
        routes: {
            overlay: "/tts",
            panel: "/panel/tts",
            config: "/config/tts"
        }
    },
    {
        get name() {
            return t("pollsSection.polls");
        },
        isInDevelopment: false,
        get description() {
            return t("app.routes.theCurrentTwitchPollWithIts");
        },
        routes: {
            overlay: "/polls",
            panel: "/panel/polls",
            config: "/config/polls"
        }
    },
    {
        get name() {
            return t("pollsSection.predictions");
        },
        isInDevelopment: false,
        get description() {
            return t("app.routes.theCurrentTwitchPredictionTheBets");
        },
        routes: {
            overlay: "/predictions",
            panel: "/panel/predictions",
            config: "/config/predictions"
        }
    },
    {
        name: "Starting Soon",
        isInDevelopment: false,
        get description() {
            return t("app.getMetadata.startingSoonOverlayForTheStream");
        },
        routes: {
            overlay: "/starting-soon",
            panel: "/panel/starting-soon",
            config: "/config/starting-soon"
        }
    },
    {
        name: "Be Right Back",
        isInDevelopment: false,
        get description() {
            return t("app.getMetadata.beRightBackOverlayForThe");
        },
        routes: {
            overlay: "/be-right-back",
            panel: "/panel/be-right-back",
            config: "/config/be-right-back"
        }
    },
    {
        name: "Ending",
        isInDevelopment: false,
        get description() {
            return t("app.getMetadata.endingOverlayForTheStream");
        },
        routes: {
            overlay: "/ending",
            panel: "/panel/ending",
            config: "/config/ending"
        }
    }
] as Page[];

const MAIN_LINKS = [
    {
        href: "/dashboard",
        icon: Monitor,
        title: "Dashboard",
        get description() {
            return t("app.routes.setUpAlertsEventsConnectionsAnd");
        }
    },
    {
        href: "/settings",
        icon: Settings,
        get title() {
            return t("app.getMetadata.settings");
        },
        get description() {
            return t("app.routes.generalPreferencesOfTheApplicationAnd");
        }
    }
];

const SECONDARY_LINKS = [
    {
        href: "/update",
        icon: RotateCwClock,
        get title() {
            return t("app.getMetadata.update");
        },
        get description() {
            return t("app.routes.applicationUpdate");
        }
    },
    {
        href: "/changelog",
        icon: ListClock,
        title: "Changelog",
        get description() {
            return t("app.routes.applicationChangelog");
        }
    }
];

function RouteColumn({ title, route }: Readonly<{ title: string; route?: string }>) {
    if (!route) {
        return <div className="home-page-column home-page-column--empty" />;
    }

    return (
        <div className="home-page-column">
            <span className="home-page-column-title">{title}</span>

            <div className="home-page-column-actions">
                <CopyButton
                    value={`${AppConfig.web}${route}`}
                    label={t("app.routes.copyTheURL", { name: title.toLowerCase() })}
                />

                <a
                    href={route}
                    target="_blank"
                    rel="noreferrer"
                    className="home-page-action"
                    aria-label={t("app.routes.open", { name: title.toLowerCase() })}
                    title={t("app.routes.open", { name: title.toLowerCase() })}
                >
                    <ExternalLink size={15} />
                    <span>{t("chatComposer.open")}</span>
                </a>
            </div>
        </div>
    );
}

export default function HomePage() {
    const [lastVersion, setLastVersion] = useState<string | null>(null);

    /** Solo se guarda una versión más reciente que la instalada. */
    const applyLatestVersion = useCallback((version: string | undefined) => {
        if (version && compareVersions(AppConfig.version, version) < 0) {
            setLastVersion(version.replace(/^v/, ""));
        }
    }, []);

    // El evento del socket solo llega si la página ya está abierta: al cargar se consulta la última versión.
    useEffect(() => {
        const controller = new AbortController();

        fetch("/api/update/version", { cache: "no-store", signal: controller.signal })
            .then(response => (response.ok ? (response.json() as Promise<{ version?: string }>) : null))
            .then(data => applyLatestVersion(data?.version))
            .catch(() => {
                // Sin conexión con el servidor de versiones: el aviso llegará por el socket si lo hay.
            });

        return () => controller.abort();
    }, [applyLatestVersion]);

    useEvent(MessageType.AplicationUpdateAvailable, (data: { version: string }) => {
        applyLatestVersion(data.version);
    });

    return (
        <main className="home">
            <header className="home-header">
                <div className="home-header-title">
                    <img
                        src="/Wavyn-APP.png"
                        alt="Wavyn - APP"
                    />
                    <div>
                        <h1>Wavyn - APP</h1>
                        <p>{t("app.getMetadata.applicationControlCenter")}</p>
                    </div>
                </div>

                <div className="home-header-actions">
                    <Tutorial tutorial={TUTORIALS.home} />

                    {/* De package.json (como /update). */}
                    <VersionBadge
                        version={AppConfig.version}
                        available={lastVersion}
                    />
                </div>
            </header>

            <section className="home-grid">
                {MAIN_LINKS.map(({ href, icon: Icon, title, description }) => (
                    <Link
                        key={href}
                        to={href}
                        className="home-card"
                    >
                        <div className="home-card-top">
                            <div className="home-card-icon">
                                <Icon size={26} />
                            </div>

                            <div className="home-card-content">
                                <h2>{title}</h2>

                                <p>{description}</p>
                            </div>
                        </div>

                        <span className="home-card-link">{t("chatComposer.open")}</span>
                    </Link>
                ))}
            </section>

            <section className="home-subgrid">
                {SECONDARY_LINKS.map(({ href, icon: Icon, title, description }) => (
                    <Link
                        key={href}
                        to={href}
                        className="home-subcard"
                    >
                        <div className="home-subcard-icon">
                            <Icon size={26} />
                        </div>

                        <h2>{title}</h2>

                        <p>{description}</p>

                        <span className="home-subcard-link">{t("chatComposer.open")}</span>
                    </Link>
                ))}
            </section>

            <section className="home-share">
                <div className="home-share-icon">
                    <Keyboard size={17} />
                </div>

                <div className="home-share-text">
                    <h2>{t("app.controlsPage.title")}</h2>

                    <p>{t("app.controlsPage.home")}</p>
                </div>

                <Link
                    to="/controls"
                    className="home-page-action"
                    aria-label={`${t("chatComposer.open")} ${t("app.controlsPage.title")}`}
                >
                    <ArrowRight size={15} />
                    <span>{t("chatComposer.open")}</span>
                </Link>
            </section>

            <section className="home-share">
                <div className="home-share-icon">
                    <ShieldCheck size={17} />
                </div>

                <div className="home-share-text">
                    <h2>{t("app.moderationLink.title")}</h2>

                    <p>{t("app.moderationLink.description")}</p>
                </div>

                <CopyButton
                    value={AppConfig.moderationDownload}
                    label={t("app.moderationLink.label")}
                >
                    {t("app.moderationLink.copy")}
                </CopyButton>
            </section>

            <section className="home-pages">
                <div className="home-pages-header">
                    <h2>{t("app.routes.components")}</h2>

                    <p>{t("app.routes.openTheOverlaysAndPanelsOf")}</p>
                </div>

                <div className="home-page-list">
                    {pages.map(page => (
                        <article
                            key={page.name}
                            className="home-page"
                        >
                            {page.isInDevelopment && <div className="home-page-tag">{t("app.routes.inDevelopment")}</div>}
                            <div className="home-page-info">
                                <strong>{page.name}</strong>

                                {page.description && <span>{page.description}</span>}
                            </div>

                            {page.routes.config ? (
                                <Link
                                    to={page.routes.config}
                                    className="home-page-action home-page-config"
                                    aria-label={`${page.viewOnly ? t("app.routes.view") : t("app.connectionsOverview.setUp")} ${page.name}`}
                                    title={`${page.viewOnly ? t("app.routes.view") : t("app.connectionsOverview.setUp")} ${page.name}`}
                                >
                                    {page.viewOnly ? <Eye size={15} /> : <SlidersHorizontal size={15} />}
                                    <span>{page.viewOnly ? t("app.routes.view") : t("app.connectionsOverview.setUp")}</span>
                                </Link>
                            ) : (
                                <span />
                            )}

                            <div className="home-page-columns">
                                <RouteColumn
                                    title="Overlay"
                                    route={page.routes.overlay}
                                />

                                <RouteColumn
                                    title="Panel"
                                    route={page.routes.panel}
                                />
                            </div>
                        </article>
                    ))}
                </div>
            </section>
        </main>
    );
}
