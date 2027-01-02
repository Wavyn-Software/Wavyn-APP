// src/components/Controls/Programs.tsx

import { Download } from "lucide-react";
import { siGithub } from "simple-icons";

import { t } from "@wavyn/core/i18n";
import SimpleIconComponent from "@wavyn/core/components/Icons/SimpleIconComponent";

const STREAM_DECK = "https://github.com/Wavyn-Software/Wavyn-Stream-Deck";
const MACRO_DECK = "https://github.com/Wavyn-Software/Wavyn-Macro-Deck";

interface Program {
    name: string;
    /** La página oficial donde se descarga el programa. */
    program: string;
    /** Nuestro plugin y su proyecto. */
    download: string;
    repository: string;
    readonly text: string;
    /** Otra forma de hacerlo, con las direcciones de esta página. */
    other?: { name: string; url: string };
}

const PROGRAMS: Program[] = [
    {
        name: "Elgato Stream Deck",
        program: "https://www.elgato.com/downloads",
        download: `${STREAM_DECK}/releases/latest/download/Wavyn-APP.streamDeckPlugin`,
        repository: STREAM_DECK,
        get text() {
            return t("app.controlsPage.streamDeck");
        },
        other: {
            name: "API Request",
            url: "https://marketplace.elgato.com/product/api-request-dc7f3a02-e32c-4daf-b5a9-48c618deb6d1"
        }
    },
    {
        name: "MiraBox Stream Dock",
        program: "https://mirabox.net/pages/download",
        download: `${STREAM_DECK}/releases/latest/download/com.wavyn-software.app.sdPlugin`,
        repository: STREAM_DECK,
        get text() {
            return t("app.controlsPage.streamDock");
        }
    },
    {
        name: "Macro Deck 3",
        program: "https://macro-deck.app/",
        download: `${MACRO_DECK}/releases/latest/download/Wavyn-APP.macroDeckPlugin`,
        repository: MACRO_DECK,
        get text() {
            return t("app.controlsPage.macroDeck");
        }
    }
];

/** El plugin de cada programa, con el estado de cada cosa en su botón. */
export default function Programs() {
    return (
        <section className="controls-programs">
            {PROGRAMS.map(({ name, program, download, repository, text, other }) => (
                <article
                    key={name}
                    className="controls-program"
                >
                    <h2>{name}</h2>

                    <p>{text}</p>

                    {other && (
                        <p>
                            {t("app.controlsPage.other")}{" "}
                            <a
                                href={other.url}
                                target="_blank"
                                rel="noreferrer"
                            >
                                {other.name}
                            </a>
                        </p>
                    )}

                    <div className="controls-program__links">
                        <a
                            className="panel-button panel-button--primary controls-program__plugin"
                            href={download}
                            target="_blank"
                            rel="noreferrer"
                        >
                            <Download size={15} />
                            {t("app.controlsPage.downloadPlugin")}
                        </a>

                        <a
                            className="panel-button"
                            href={program}
                            target="_blank"
                            rel="noreferrer"
                        >
                            <Download size={15} />
                            {t("app.controlsPage.downloadProgram")}
                        </a>

                        <a
                            className="panel-button"
                            href={repository}
                            target="_blank"
                            rel="noreferrer"
                        >
                            <SimpleIconComponent
                                icon={siGithub}
                                size={15}
                                color="currentColor"
                            />
                            GitHub
                        </a>
                    </div>
                </article>
            ))}
        </section>
    );
}
