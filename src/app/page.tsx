// src/app/page.tsx

import { Copy, ExternalLink, Monitor, Settings } from "lucide-react";
import Link from "next/link";

import CopyButton from "@/components/CopyButton/CopyButton";
import { overlays } from "@/shared/overlays/registry";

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

            <section className="home-overlays">
                <div className="home-overlays-header">
                    <h2>Overlays</h2>

                    <p>Copia la URL o abre directamente cualquier overlay.</p>
                </div>

                <div className="home-overlay-list">
                    {overlays.map(overlay => (
                        <div
                            key={overlay.id}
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
        </main>
    );
}
