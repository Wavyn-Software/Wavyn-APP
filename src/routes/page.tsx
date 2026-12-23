// src/routes/page.tsx

import { ExternalLink, Eye, ListClock, Monitor, RotateCwClock, Settings, SlidersHorizontal } from "lucide-react";

import { Link } from "react-router";

import CopyButton from "@wavyn/core/components/ui/CopyButton";
import { AppConfig } from "@/config/app";
import { useCallback, useEffect, useState } from "react";
import { compareVersions } from "@/utils/compareVersions";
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
        name: "Alertas",
        isInDevelopment: false,
        description: "Sistema de alertas del stream.",
        routes: {
            overlay: "/alerts",
            panel: "/panel/alerts",
            config: "/config/alerts"
        }
    },
    {
        name: "Feed de actividad",
        isInDevelopment: false,
        description: "Historial de todos los eventos de alertas, con filtros y búsqueda.",
        routes: {
            panel: "/panel/activity-feed",
            config: "/config/activity-feed"
        },
        viewOnly: true
    },
    {
        name: "Moderación",
        isInDevelopment: false,
        description: "Quién ha hecho qué en el canal: sanciones, mensajes borrados, AutoMod, modos del chat y modo escudo.",
        routes: {
            panel: "/panel/moderation",
            config: "/config/moderation"
        },
        viewOnly: true
    },
    {
        name: "Multi Chat",
        isInDevelopment: false,
        description: "Gestor de múltiples chats para el stream.",
        routes: {
            panel: "/panel/multi-chat",
            config: "/config/multi-chat"
        },
        viewOnly: true
    },
    {
        name: "Chat",
        isInDevelopment: false,
        description: "Chat principal del stream.",
        routes: {
            overlay: "/chat",
            panel: "/panel/chat",
            config: "/config/chat"
        }
    },
    {
        name: "Chat (WhatsApp)",
        isInDevelopment: false,
        description: "Chat con formato de WhatsApp para el stream.",
        routes: {
            overlay: "/wa-chat",
            panel: "/panel/wa-chat",
            config: "/config/wa-chat"
        }
    },
    {
        name: "Chat (Lineal)",
        isInDevelopment: false,
        description: "Chat en horizontal para el stream.",
        routes: {
            overlay: "/lineal-chat",
            panel: "/panel/lineal-chat",
            config: "/config/lineal-chat"
        }
    },
    {
        name: "Chat (Vertical)",
        isInDevelopment: false,
        description: "Chat vertical unificado, sin controles de moderación ni etiquetas de plataforma.",
        routes: {
            overlay: "/vertical-chat",
            panel: "/panel/vertical-chat",
            config: "/config/vertical-chat"
        }
    },
    {
        name: "Redes Sociales",
        isInDevelopment: false,
        description: "Overlay de redes sociales para el stream.",
        routes: {
            overlay: "/social-media",
            panel: "/panel/social-media",
            config: "/config/social-media"
        }
    },
    {
        name: "Eventos",
        isInDevelopment: false,
        description: "Eventos para mostrar en el stream.",
        routes: {
            overlay: "/event",
            panel: "/panel/event",
            config: "/config/event"
        }
    },
    {
        name: "Encuestas",
        isInDevelopment: false,
        description: "La encuesta de Twitch en curso, con sus votos en directo y el resultado al terminar.",
        routes: {
            overlay: "/polls",
            panel: "/panel/polls",
            config: "/config/polls"
        }
    },
    {
        name: "Predicciones",
        isInDevelopment: false,
        description: "La predicción de Twitch en curso, lo apostado y el ganador al resolverse.",
        routes: {
            overlay: "/predictions",
            panel: "/panel/predictions",
            config: "/config/predictions"
        }
    },
    {
        name: "Starting Soon",
        isInDevelopment: false,
        description: "Overlay de 'Starting Soon' para el stream.",
        routes: {
            overlay: "/starting-soon",
            panel: "/panel/starting-soon",
            config: "/config/starting-soon"
        }
    },
    {
        name: "Be Right Back",
        isInDevelopment: false,
        description: "Overlay de 'Be Right Back' para el stream.",
        routes: {
            overlay: "/be-right-back",
            panel: "/panel/be-right-back",
            config: "/config/be-right-back"
        }
    },
    {
        name: "Ending",
        isInDevelopment: false,
        description: "Overlay de 'Ending' para el stream.",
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
        description: "Configura alertas, eventos, conexiones y todos los componentes del stream."
    },
    {
        href: "/settings",
        icon: Settings,
        title: "Configuración",
        description: "Preferencias generales de la aplicación y del servidor."
    }
];

const SECONDARY_LINKS = [
    { href: "/update", icon: RotateCwClock, title: "Actualización", description: "Actualización de la aplicación." },
    { href: "/changelog", icon: ListClock, title: "Changelog", description: "Changelog de la aplicación." }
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
                    label={`Copiar URL del ${title.toLowerCase()}`}
                />

                <a
                    href={route}
                    target="_blank"
                    rel="noreferrer"
                    className="home-page-action"
                    aria-label={`Abrir ${title.toLowerCase()}`}
                    title={`Abrir ${title.toLowerCase()}`}
                >
                    <ExternalLink size={15} />
                    <span>Abrir</span>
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
                        <p>Centro de control de la aplicación.</p>
                    </div>
                </div>

                <div className="home-header-actions">
                    {/* De package.json (como /update). */}
                    <div className="home-header-version">v{AppConfig.version}</div>

                    {lastVersion && (
                        <Link
                            className="home-header-version home-header-version--update"
                            to={`/update`}
                        >
                            <RotateCwClock size={13} />
                            Actualizar a la v{lastVersion}
                        </Link>
                    )}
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

                        <span className="home-card-link">Abrir</span>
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

                        <span className="home-subcard-link">Abrir</span>
                    </Link>
                ))}
            </section>

            <section className="home-pages">
                <div className="home-pages-header">
                    <h2>Componentes</h2>

                    <p>Accede a los overlays y paneles de cada componente del stream.</p>
                </div>

                <div className="home-page-list">
                    {pages.map(page => (
                        <article
                            key={page.name}
                            className="home-page"
                        >
                            {page.isInDevelopment && <div className="home-page-tag">En Desarrollo</div>}
                            <div className="home-page-info">
                                <strong>{page.name}</strong>

                                {page.description && <span>{page.description}</span>}
                            </div>

                            {page.routes.config ? (
                                <Link
                                    to={page.routes.config}
                                    className="home-page-action home-page-config"
                                    aria-label={`${page.viewOnly ? "Ver" : "Configurar"} ${page.name}`}
                                    title={`${page.viewOnly ? "Ver" : "Configurar"} ${page.name}`}
                                >
                                    {page.viewOnly ? <Eye size={15} /> : <SlidersHorizontal size={15} />}
                                    <span>{page.viewOnly ? "Ver" : "Configurar"}</span>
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
