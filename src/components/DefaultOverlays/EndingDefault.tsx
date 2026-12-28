import { Radio } from "lucide-react";

import { t } from "@wavyn/core/i18n";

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
                        <span>{t("app.endingDefault.streamENDED")}</span>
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
                            <p className="ending-default__overline">{t("app.endingDefault.thanksFORJOININGUS")}</p>

                            <h1 className="ending-default__title">
                                {t("app.endingDefault.seeYOU")}
                                <span>{t("app.endingDefault.nextTIME")}</span>
                            </h1>
                        </div>
                    </div>

                    <div className="ending-default__separator">
                        <span />
                    </div>

                    <footer className="ending-default__bottom">
                        <p className="ending-default__subtitle">{t("app.endingDefault.thankYouForBeingPartOf")}</p>

                        <div className="ending-default__footer">
                            <span className="ending-default__footer-mark" />
                            <span>{t("app.endingDefault.theNEXTSTREAMAWAITS")}</span>
                            <span className="ending-default__footer-mark" />
                        </div>
                    </footer>
                </section>
            </div>
        </main>
    );
}
