// src/components/Update/ChangelogComponent.tsx

"use client";

import { CalendarDays, PackageOpen } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import Loading from "@/components/Panel/Loading";
import ChangelogDataComponent from "./ChangelogDataComponent";

const DEFAULT_VERSIONS_PER_PAGE = 8;
const ENORMOUS_VERSIONS_PER_PAGE = DEFAULT_VERSIONS_PER_PAGE * 2;
const BIG_VERSIONS_PER_PAGE = Math.floor(DEFAULT_VERSIONS_PER_PAGE * 1.5);
const COMPACT_VERSIONS_PER_PAGE = DEFAULT_VERSIONS_PER_PAGE / 2;

interface ChangelogData {
    version: string;
    type: "major" | "minor" | "patch";
    description: string;
    date: string;
}

/**
 * Agrupa:
 * 0.13.0 -> 0.13
 * 0.13.1 -> 0.13
 * 0.13.2 -> 0.13
 *
 * De esta forma cada tab representa una serie completa.
 */
function getVersionGroup(version: string) {
    const parts = version.replace(/^v/, "").split(".");

    if (parts.length >= 2) {
        return `${parts[0]}.${parts[1]}`;
    }

    return version.replace(/^v/, "");
}

function getVersionType(type: ChangelogData["type"]) {
    switch (type) {
        case "major":
            return "Major";

        case "minor":
            return "Minor";

        case "patch":
            return "Patch";
    }
}

export default function ChangelogComponent() {
    const [isLoading, setIsLoading] = useState(true);
    const [changelogData, setChangelogData] = useState<ChangelogData[]>([]);

    const [currentPage, setCurrentPage] = useState(0);
    const [versionsPerPage, setVersionsPerPage] = useState(DEFAULT_VERSIONS_PER_PAGE);

    useEffect(() => {
        const handleResize = () => {
            const width = window.innerWidth;

            console.log("Ancho de ventana:", width);

            if (width <= 775) {
                setVersionsPerPage(COMPACT_VERSIONS_PER_PAGE);
            } else if (width <= 1250) {
                setVersionsPerPage(DEFAULT_VERSIONS_PER_PAGE);
            } else if (width <= 1600) {
                setVersionsPerPage(BIG_VERSIONS_PER_PAGE);
            } else {
                setVersionsPerPage(ENORMOUS_VERSIONS_PER_PAGE);
            }
        };

        handleResize();

        window.addEventListener("resize", handleResize);

        return () => {
            window.removeEventListener("resize", handleResize);
        };
    }, []);

    const groups = useMemo(() => {
        const grouped = new Map<string, ChangelogData[]>();

        for (const entry of changelogData) {
            const group = getVersionGroup(entry.version);

            if (!grouped.has(group)) {
                grouped.set(group, []);
            }

            grouped.get(group)!.push(entry);
        }

        return Array.from(grouped.entries());
    }, [changelogData]);

    const totalPages = Math.max(1, Math.ceil(groups.length / versionsPerPage));

    const visibleGroups = useMemo(
        () => groups.slice(currentPage * versionsPerPage, (currentPage + 1) * versionsPerPage),
        [groups, currentPage, versionsPerPage] // Añadir versionsPerPage
    );

    const [activeVersion, setActiveVersion] = useState("");

    const activeEntries = useMemo(() => {
        return groups.find(([version]) => version === activeVersion)?.[1] ?? [];
    }, [groups, activeVersion]);

    useEffect(() => {
        async function fetchChangelog() {
            try {
                const response = await fetch("/api/changelog", {
                    method: "GET",
                    cache: "no-store"
                });

                if (!response.ok) {
                    throw new Error(`HTTP ${response.status}`);
                }

                const data = await response.json();

                setChangelogData(data);
            } catch {
                setChangelogData([]);
            }
        }

        void fetchChangelog();
    }, []);

    useEffect(() => {
        if (groups.length === 0) {
            setActiveVersion("");
            return;
        }

        setActiveVersion(current => {
            if (groups.some(([version]) => version === current)) {
                return current;
            }

            return groups[0][0];
        });
        setIsLoading(false);
    }, [groups]);

    useEffect(() => {
        setCurrentPage(page => Math.min(page, Math.max(0, totalPages - 1)));
    }, [totalPages]);

    return (
        <section className="changelog">
            {isLoading ? (
                <div className="changelog-loading">
                    <Loading message="Cargando changelog..." />
                </div>
            ) : (
                <>
                    {/* Tabs */}
                    <div className="changelog-tabs-wrapper">
                        <div className="changelog-tabs-pagination">
                            <div className="changelog-tabs-pagination-buttons">
                                <button
                                    type="button"
                                    className="changelog-page-button"
                                    aria-label="Primera página de versiones"
                                    title="Primera página"
                                    disabled={currentPage === 0}
                                    onClick={() => setCurrentPage(0)}
                                >
                                    {"<<"}
                                </button>

                                <button
                                    type="button"
                                    className="changelog-page-button"
                                    aria-label="Página anterior de versiones"
                                    title="Página anterior"
                                    disabled={currentPage === 0}
                                    onClick={() => setCurrentPage(page => Math.max(0, page - 1))}
                                >
                                    {"<"}
                                </button>

                                <button
                                    type="button"
                                    className="changelog-page-button"
                                    aria-label="Página siguiente de versiones"
                                    title="Página siguiente"
                                    disabled={currentPage >= totalPages - 1}
                                    onClick={() => setCurrentPage(page => Math.min(totalPages - 1, page + 1))}
                                    data-button-responsive="true"
                                >
                                    {">"}
                                </button>

                                <button
                                    type="button"
                                    className="changelog-page-button"
                                    aria-label="Última página de versiones"
                                    title="Última página"
                                    disabled={currentPage >= totalPages - 1}
                                    onClick={() => setCurrentPage(totalPages - 1)}
                                    data-button-responsive="true"
                                >
                                    {">>"}
                                </button>
                            </div>

                            <div
                                className="changelog-tabs"
                                role="tablist"
                                aria-label="Versiones"
                            >
                                {visibleGroups.map(([version, entries]) => (
                                    <button
                                        key={version}
                                        type="button"
                                        role="tab"
                                        aria-selected={activeVersion === version}
                                        className={`changelog-tab ${activeVersion === version ? "changelog-tab--active" : ""}`}
                                        onClick={() => setActiveVersion(version)}
                                    >
                                        <span>v{version}</span>
                                        <small>{entries.length}</small>
                                    </button>
                                ))}
                            </div>

                            <div className="changelog-tabs-pagination-buttons">
                                <button
                                    type="button"
                                    className="changelog-page-button"
                                    aria-label="Página siguiente de versiones"
                                    title="Página siguiente"
                                    disabled={currentPage >= totalPages - 1}
                                    onClick={() => setCurrentPage(page => Math.min(totalPages - 1, page + 1))}
                                    data-button-responsive-hidden="true"
                                >
                                    {">"}
                                </button>

                                <button
                                    type="button"
                                    className="changelog-page-button"
                                    aria-label="Última página de versiones"
                                    title="Última página"
                                    disabled={currentPage >= totalPages - 1}
                                    onClick={() => setCurrentPage(totalPages - 1)}
                                    data-button-responsive-hidden="true"
                                >
                                    {">>"}
                                </button>
                            </div>
                        </div>
                    </div>
                    {/* Contenido */}
                    <div className="changelog-content">
                        <div className="changelog-version-header">
                            <div className="changelog-version-title">
                                <span>VERSIÓN</span>

                                <h3>v{activeVersion}</h3>
                            </div>

                            <span className="changelog-version-count">
                                {activeEntries.length} {activeEntries.length === 1 ? "cambio" : "cambios"}
                            </span>
                        </div>

                        <div className="changelog-list">
                            {activeEntries.map(entry => (
                                <article
                                    key={`${entry.version}-${entry.date}`}
                                    className="changelog-entry"
                                >
                                    <div className="changelog-entry-marker">
                                        <div />
                                    </div>

                                    <div className="changelog-entry-content">
                                        <div className="changelog-entry-top">
                                            <div className="changelog-entry-version">
                                                <span>v{entry.version.replace(/^v/, "")}</span>

                                                <span className={`changelog-entry-type changelog-entry-type--${entry.type}`}>
                                                    {getVersionType(entry.type)}
                                                </span>
                                            </div>

                                            <time className="changelog-entry-date">
                                                <CalendarDays size={13} />
                                                {entry.date.split("-").reverse().join("/")}
                                            </time>
                                        </div>

                                        <div className="changelog-entry-description">
                                            <ChangelogDataComponent message={entry.description} />
                                        </div>
                                    </div>
                                </article>
                            ))}
                        </div>

                        {activeEntries.length === 0 && (
                            <div className="changelog-empty">
                                <PackageOpen size={28} />

                                <strong>No hay cambios</strong>

                                <span>No hay entradas disponibles para esta versión.</span>
                            </div>
                        )}
                    </div>
                </>
            )}
        </section>
    );
}
