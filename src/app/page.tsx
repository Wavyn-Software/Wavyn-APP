// src/app/page.tsx

"use client";

import { Construction, ExternalLink, ListClock, Monitor, RotateCwClock, Settings } from "lucide-react";

import Link from "next/link";

import CopyButton from "@/components/CopyButton/CopyButton";
import { useState } from "react";
import useEvent from "@/core/events/useEvent";
import { MessageType } from "@/shared/socket/MessageType";

interface Page {
    name: string;
    isInDevelopment?: boolean;
    description?: string;
    routes: {
        overlay?: string;
        panel?: string;
    };
}

const pages = [
    {
        name: "Alertas",
        isInDevelopment: false,
        description: "Sistema de alertas del stream.",
        routes: {
            overlay: "/alerts",
            panel: "/panel/alerts"
        }
    },
    {
        name: "Multi Chat",
        isInDevelopment: false,
        description: "Gestor de múltiples chats para el stream.",
        routes: {
            panel: "/panel/multi-chat"
        }
    },
    {
        name: "Chat",
        isInDevelopment: false,
        description: "Chat principal del stream.",
        routes: {
            overlay: "/chat",
            panel: "/panel/chat"
        }
    },
    {
        name: "Chat (WhatsApp)",
        isInDevelopment: false,
        description: "Chat con formato de WhatsApp para el stream.",
        routes: {
            overlay: "/wa-chat",
            panel: "/panel/wa-chat"
        }
    },
    {
        name: "Chat (Lineal)",
        isInDevelopment: false,
        description: "Chat en horizontal para el stream.",
        routes: {
            overlay: "/lineal-chat",
            panel: "/panel/lineal-chat"
        }
    },
    {
        name: "Chat (Vertical)",
        isInDevelopment: false,
        description: "Chat vertical unificado, sin controles de moderación ni etiquetas de plataforma.",
        routes: {
            overlay: "/vertical-chat",
            panel: "/panel/vertical-chat"
        }
    },
    {
        name: "Redes Sociales",
        isInDevelopment: false,
        description: "Overlay de redes sociales para el stream.",
        routes: {
            overlay: "/social-media",
            panel: "/panel/social-media"
        }
    },
    {
        name: "Eventos",
        isInDevelopment: false,
        description: "Eventos para mostrar en el stream.",
        routes: {
            overlay: "/event",
            panel: "/panel/event"
        }
    },
    {
        name: "Starting Soon",
        isInDevelopment: false,
        description: "Overlay de 'Starting Soon' para el stream.",
        routes: {
            overlay: "/starting-soon",
            panel: "/panel/starting-soon"
        }
    },
    {
        name: "Be Right Back",
        isInDevelopment: false,
        description: "Overlay de 'Be Right Back' para el stream.",
        routes: {
            overlay: "/be-right-back",
            panel: "/panel/be-right-back"
        }
    },
    {
        name: "Ending",
        isInDevelopment: false,
        description: "Overlay de 'Ending' para el stream.",
        routes: {
            overlay: "/ending",
            panel: "/panel/ending"
        }
    }
] as Page[];

export default function HomePage() {
    const [lastVersion, setLastVersion] = useState<string | null>(null);

    useEvent(MessageType.AplicationUpdateAvailable, (data: { version: string }) => {
        setLastVersion(data.version);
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
                    <div className="home-header-version">v{process.env.NEXT_PUBLIC_APP_VERSION}</div>

                    {lastVersion && (
                        <Link
                            className="home-header-version home-header-version--update"
                            href={`/update`}
                        >
                            <RotateCwClock size={16} />
                            Actualizar a la v{lastVersion}
                        </Link>
                    )}
                </div>
            </header>

            <div className="home-message-development">
                <div className="home-message-development-icon">
                    <Construction size={40} />
                </div>

                <div className="home-message-development-content">
                    <strong>Aplicación en desarrollo</strong>

                    <p>
                        La aplicación se encuentra en fase de desarrollo. Muchos de los componentes aún no están disponibles, y
                        algunos pueden no funcionar correctamente.
                    </p>
                </div>
            </div>

            <section className="home-grid">
                <Link
                    href="/dashboard"
                    className="home-card"
                >
                    <div className="home-card-top">
                        <div className="home-card-icon">
                            <Monitor size={26} />
                        </div>

                        <div className="home-card-content">
                            <h2>Dashboard</h2>

                            <p>Configura alertas, eventos, conexiones y todos los componentes del stream.</p>
                        </div>
                    </div>

                    <span className="home-card-link">Abrir</span>
                </Link>

                <Link
                    href="/settings"
                    className="home-card"
                >
                    <div className="home-card-top">
                        <div className="home-card-icon">
                            <Settings size={26} />
                        </div>

                        <div className="home-card-content">
                            <h2>Configuración</h2>

                            <p>Preferencias generales de la aplicación y del servidor.</p>
                        </div>
                    </div>

                    <span className="home-card-link">Abrir</span>
                </Link>
            </section>

            <section className="home-subgrid">
                <Link
                    href="/update"
                    className="home-subcard"
                >
                    <div className="home-subcard-icon">
                        <RotateCwClock size={26} />
                    </div>

                    <h2>Actualización</h2>

                    <p>Actualización de la aplicación.</p>

                    <span className="home-subcard-link">Abrir</span>
                </Link>

                <Link
                    href="/changelog"
                    className="home-subcard"
                >
                    <div className="home-subcard-icon">
                        <ListClock size={26} />
                    </div>

                    <h2>Changelog</h2>

                    <p>Changelog de la aplicación.</p>

                    <span className="home-subcard-link">Abrir</span>
                </Link>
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

                            <div className="home-page-columns">
                                {page.routes.overlay ? (
                                    <div className="home-page-column">
                                        <span className="home-page-column-title">Overlay</span>

                                        <div className="home-page-column-actions">
                                            <CopyButton value={`http://localhost:5180${page.routes.overlay}`} />

                                            <a
                                                href={page.routes.overlay}
                                                target="_blank"
                                                rel="noreferrer"
                                                className="home-page-action"
                                            >
                                                <ExternalLink size={15} />
                                                Abrir
                                            </a>
                                        </div>
                                    </div>
                                ) : (
                                    <div />
                                )}

                                {page.routes.panel ? (
                                    <div className="home-page-column">
                                        <span className="home-page-column-title">Panel</span>

                                        <div className="home-page-column-actions">
                                            <CopyButton value={`http://localhost:5180${page.routes.panel}`} />

                                            <a
                                                href={page.routes.panel}
                                                target="_blank"
                                                rel="noreferrer"
                                                className="home-page-action"
                                            >
                                                <ExternalLink size={15} />
                                                Abrir
                                            </a>
                                        </div>
                                    </div>
                                ) : (
                                    <div />
                                )}
                            </div>
                        </article>
                    ))}
                </div>
            </section>
        </main>
    );
}
