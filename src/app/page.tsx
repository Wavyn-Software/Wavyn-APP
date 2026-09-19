// src/app/page.tsx

import { ExternalLink, Monitor, Settings } from "lucide-react";
import Link from "next/link";

import CopyButton from "@/components/CopyButton/CopyButton";

const panels = [
    {
        name: "Alertas",
        description: "Panel para gestionar y visualizar las alertas.",
        route: "/panel/alerts"
    },
    {
        name: "Chat",
        description: "Panel para gestionar y visualizar el chat.",
        route: "/panel/chat"
    },
    {
        name: "Chat (WhatsApp)",
        description: "Panel para gestionar y visualizar el chat con estilo de WhatsApp.",
        route: "/panel/wa-chat"
    },
    {
        name: "Eventos",
        description: "Panel para gestionar y visualizar los eventos.",
        route: "/panel/event"
    }
];

const overlays = [
    {
        name: "Alertas",
        description: "Overlay para mostrar las alertas del stream.",
        route: "/alerts"
    },
    {
        name: "Chat",
        description: "Overlay para mostrar el chat del stream.",
        route: "/chat"
    },
    {
        name: "Chat (WhatsApp)",
        description: "Overlay para mostrar el chat con stilo de WhatsApp del stream.",
        route: "/wa-chat"
    },
    {
        name: "Eventos",
        description: "Overlay para mostrar los eventos del stream.",
        route: "/event"
    }
];

export default function HomePage() {
    return (
        <main className="home">
            <header className="home-header">
                <h1>Streaming</h1>

                <p>Centro de control de la aplicación.</p>
            </header>

            <section className="home-grid">
                <Link
                    href="/dashboard"
                    className="home-card"
                >
                    <div className="home-card-icon">
                        <Monitor size={26} />
                    </div>

                    <h2>Dashboard</h2>

                    <p>Configura alertas, eventos, conexiones y todos los componentes del stream.</p>

                    <span className="home-card-link">Abrir</span>
                </Link>

                <Link
                    href="/settings"
                    className="home-card"
                >
                    <div className="home-card-icon">
                        <Settings size={26} />
                    </div>

                    <h2>Configuración</h2>

                    <p>Preferencias generales de la aplicación y del servidor.</p>

                    <span className="home-card-link">Abrir</span>
                </Link>
            </section>

            <div className="home-cards">
                <section className="home-overlays">
                    <div className="home-overlays-header">
                        <h2>Paneles</h2>

                        <p>Copia la URL o abre directamente cualquier panel.</p>
                    </div>

                    <div className="home-overlay-list">
                        {panels.map(panel => (
                            <div
                                key={panel.route}
                                className="home-overlay"
                            >
                                <div className="home-overlay-info">
                                    <strong>{panel.name}</strong>

                                    <span>{panel.description}</span>
                                </div>

                                <div className="home-overlay-actions">
                                    <CopyButton value={`http://localhost:5180${panel.route}`} />

                                    <a
                                        href={panel.route}
                                        target="_blank"
                                        rel="noreferrer"
                                    >
                                        <ExternalLink size={16} />
                                        Abrir
                                    </a>
                                </div>
                            </div>
                        ))}
                    </div>
                </section>

                <section className="home-overlays">
                    <div className="home-overlays-header">
                        <h2>Overlays</h2>

                        <p>Copia la URL o abre directamente cualquier overlay.</p>
                    </div>

                    <div className="home-overlay-list">
                        {overlays.map(overlay => (
                            <div
                                key={overlay.route}
                                className="home-overlay"
                            >
                                <div className="home-overlay-info">
                                    <strong>{overlay.name}</strong>

                                    <span>{overlay.description}</span>
                                </div>

                                <div className="home-overlay-actions">
                                    <CopyButton value={`http://localhost:5180${overlay.route}`} />

                                    <a
                                        href={overlay.route}
                                        target="_blank"
                                        rel="noreferrer"
                                    >
                                        <ExternalLink size={16} />
                                        Abrir
                                    </a>
                                </div>
                            </div>
                        ))}
                    </div>
                </section>
            </div>
        </main>
    );
}
