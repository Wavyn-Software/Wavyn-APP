"use client";

import { Radio } from "lucide-react";

export default function StartingSoonDefault() {
    return (
        <main className="starting-soon-default">
            <div className="starting-soon-default__grid" />
            <div className="starting-soon-default__glow" />

            <div className="starting-soon-default__frame">
                <span className="starting-soon-default__corner starting-soon-default__corner--tl" />
                <span className="starting-soon-default__corner starting-soon-default__corner--tr" />
                <span className="starting-soon-default__corner starting-soon-default__corner--bl" />
                <span className="starting-soon-default__corner starting-soon-default__corner--br" />

                <section className="starting-soon-default__content">
                    <header className="starting-soon-default__eyebrow">
                        <span className="starting-soon-default__status-dot" />
                        <span>DIRECTO EN PREPARACIÓN</span>
                    </header>

                    <div className="starting-soon-default__hero">
                        <div className="starting-soon-default__icon">
                            <Radio
                                size={76}
                                strokeWidth={1.3}
                            />
                            <span className="starting-soon-default__icon-ring" />
                        </div>

                        <div className="starting-soon-default__heading">
                            <p className="starting-soon-default__overline">EN DIRECTO DENTRO DE POCO</p>

                            <h1 className="starting-soon-default__title">
                                COMENZAMOS
                                <span>EN BREVE</span>
                            </h1>
                        </div>
                    </div>

                    <div className="starting-soon-default__separator">
                        <span />
                    </div>

                    <footer className="starting-soon-default__bottom">
                        <p className="starting-soon-default__subtitle">Estamos preparando todo para empezar.</p>

                        <div className="starting-soon-default__footer">
                            <span className="starting-soon-default__footer-mark" />
                            <span>GRACIAS POR ESTAR AHÍ</span>
                            <span className="starting-soon-default__footer-mark" />
                        </div>
                    </footer>
                </section>
            </div>
        </main>
    );
}
