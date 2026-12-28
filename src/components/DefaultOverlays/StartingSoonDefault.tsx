import { Radio } from "lucide-react";

import { t } from "@wavyn/core/i18n";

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
                        <span>{t("app.startingSoonDefault.streamINPREPARATION")}</span>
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
                            <p className="starting-soon-default__overline">{t("app.startingSoonDefault.liveINAMOMENT")}</p>

                            <h1 className="starting-soon-default__title">
                                {t("app.startingSoonDefault.weSTART")}
                                <span>{t("app.startingSoonDefault.verySOON")}</span>
                            </h1>
                        </div>
                    </div>

                    <div className="starting-soon-default__separator">
                        <span />
                    </div>

                    <footer className="starting-soon-default__bottom">
                        <p className="starting-soon-default__subtitle">
                            {t("app.startingSoonDefault.wereGettingEverythingReadyToStart")}
                        </p>

                        <div className="starting-soon-default__footer">
                            <span className="starting-soon-default__footer-mark" />
                            <span>{t("app.startingSoonDefault.thanksFORBEINGTHERE")}</span>
                            <span className="starting-soon-default__footer-mark" />
                        </div>
                    </footer>
                </section>
            </div>
        </main>
    );
}
