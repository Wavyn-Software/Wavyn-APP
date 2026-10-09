"use client";

import { Radio, Pause } from "lucide-react";

export default function BeRightBackDefault() {
    return (
        <main className="be-right-back-default">
            <div className="be-right-back-default__grid" />
            <div className="be-right-back-default__glow" />

            <div className="be-right-back-default__frame">
                <span className="be-right-back-default__corner be-right-back-default__corner--tl" />
                <span className="be-right-back-default__corner be-right-back-default__corner--tr" />
                <span className="be-right-back-default__corner be-right-back-default__corner--bl" />
                <span className="be-right-back-default__corner be-right-back-default__corner--br" />

                <section className="be-right-back-default__content">
                    <header className="be-right-back-default__eyebrow">
                        <span className="be-right-back-default__status-dot" />
                        <span>PAUSA TEMPORAL</span>
                    </header>

                    <div className="be-right-back-default__hero">
                        <div className="be-right-back-default__icon">
                            <Radio
                                className="be-right-back-default__radio"
                                strokeWidth={1.3}
                            />

                            <span className="be-right-back-default__icon-ring" />

                            <span className="be-right-back-default__pause">
                                <Pause
                                    size={30}
                                    strokeWidth={2.5}
                                />
                            </span>
                        </div>

                        <div className="be-right-back-default__heading">
                            <p className="be-right-back-default__overline">NO TE VAYAS MUY LEJOS</p>

                            <h1 className="be-right-back-default__title">
                                VOLVEMOS
                                <span>EN BREVE</span>
                            </h1>
                        </div>
                    </div>

                    <div className="be-right-back-default__separator">
                        <span />
                    </div>

                    <footer className="be-right-back-default__bottom">
                        <p className="be-right-back-default__subtitle">Nos tomamos un pequeño descanso. ¡Ahora volvemos!</p>

                        <div className="be-right-back-default__footer">
                            <span className="be-right-back-default__footer-mark" />
                            <span>NO CAMBIES DE CANAL</span>
                            <span className="be-right-back-default__footer-mark" />
                        </div>
                    </footer>
                </section>
            </div>
        </main>
    );
}
