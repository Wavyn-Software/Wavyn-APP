"use client";

import { Radio } from "lucide-react";

export default function EndingDefault() {
    return (
        <main className="ending-default">
            <div className="ending-default__grid" />
            <div className="ending-default__glow" />

            <div className="ending-default__frame">
                <span className="ending-default__corner ending-default__corner--tl" />
                <span className="ending-default__corner ending-default__corner--tr" />
                <span className="ending-default__corner ending-default__corner--bl" />
                <span className="ending-default__corner ending-default__corner--br" />

                <section className="ending-default__content">
                    <header className="ending-default__eyebrow">
                        <span className="ending-default__status-dot" />
                        <span>DIRECTO FINALIZADO</span>
                    </header>

                    <div className="ending-default__hero">
                        <div className="ending-default__icon">
                            <Radio
                                size={76}
                                strokeWidth={1.3}
                            />
                            <span className="ending-default__icon-ring" />
                        </div>

                        <div className="ending-default__heading">
                            <p className="ending-default__overline">GRACIAS POR ACOMPAÑARNOS</p>

                            <h1 className="ending-default__title">
                                HASTA
                                <span>LA PRÓXIMA</span>
                            </h1>
                        </div>
                    </div>

                    <div className="ending-default__separator">
                        <span />
                    </div>

                    <footer className="ending-default__bottom">
                        <p className="ending-default__subtitle">Gracias por formar parte de este directo.</p>

                        <div className="ending-default__footer">
                            <span className="ending-default__footer-mark" />
                            <span>EL PRÓXIMO DIRECTO NOS ESPERA</span>
                            <span className="ending-default__footer-mark" />
                        </div>
                    </footer>
                </section>
            </div>
        </main>
    );
}
