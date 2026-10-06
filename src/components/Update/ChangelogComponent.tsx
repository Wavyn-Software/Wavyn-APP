// src/components/Update/ChangelogComponent.tsx

"use client";

import { CalendarDays, PackageOpen } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import Loading from "@/components/Panel/Loading";
import ChangelogDataComponent from "./ChangelogDataComponent";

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
        if (groups.length > 0) {
            setActiveVersion(groups[0]?.[0]);
            setIsLoading(false);
        }
    }, [groups]);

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
                        <div
                            className="changelog-tabs"
                            role="tablist"
                            aria-label="Versiones"
                        >
                            {groups.map(([version, entries]) => (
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
