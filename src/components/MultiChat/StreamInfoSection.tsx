// src/components/MultiChat/StreamInfoSection.tsx

import { ExternalLink, Search, X } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { type SimpleIcon, siKick, siTwitch, siYoutube } from "simple-icons";

import SimpleIconComponent from "@/components/Icons/SimpleIconComponent";
import ReconnectButton from "@/components/Layout/ReconnectButton";
import { Switch } from "@/components/Panel/Fields";
import PanelSection from "@/components/Panel/PanelSection";
import { useToast } from "@/core/toast/ToastContext";
import { apiRequest } from "@/lib/api";
import openExternal from "@/lib/openExternal";

import type { PlatformStreamInfo, StreamCategory, StreamInfo, StreamInfoResults } from "@/shared/models/StreamInfo";
import { PLATFORM_LABELS, Platform } from "@/shared/platform/Platform";

const PLATFORMS = [Platform.Twitch, Platform.Kick, Platform.YouTube];

const ICONS: Record<Platform, SimpleIcon> = {
    [Platform.Twitch]: siTwitch,
    [Platform.Kick]: siKick,
    [Platform.YouTube]: siYoutube
};

/** El título más largo de cada una (Kick no lo dice). */
const MAX_TITLE: Partial<Record<Platform, number>> = {
    [Platform.Twitch]: 140,
    [Platform.YouTube]: 100
};

/** Las que tienen categorías de juegos en su API. */
const WITH_CATEGORIES = [Platform.Twitch, Platform.Kick];

const SEARCH_DELAY = 300;

/** Por qué no se puede cambiar el título desde Wavyn (y se abre su página), o null si se puede. */
function blockedReason(platform: Platform, info: PlatformStreamInfo): string | null {
    if (!info.connected) return "No está conectada en Wavyn.";
    if (info.needsReconnect) return "A la cuenta le faltan permisos para cambiarlo desde aquí.";
    if (info.error) return info.error;
    if (platform === Platform.YouTube && !info.live) return "No hay ningún directo en emisión ni programado.";

    return null;
}

function OpenPage({ platform, link }: Readonly<{ platform: Platform; link: string }>) {
    return (
        <button
            type="button"
            className="panel-button"
            onClick={() => void openExternal(link)}
        >
            Abrir {platform === Platform.YouTube ? "YouTube Studio" : PLATFORM_LABELS[platform]}
            <ExternalLink size={13} />
        </button>
    );
}

const MAX_TAGS = 10;

/**
 * Las etiquetas de Twitch o Kick: las nuevas quedan pendientes hasta guardar. En Twitch solo letras y números.
 */
export function TagsEditor({
    platform,
    current,
    pending,
    disabled,
    onChange
}: Readonly<{
    platform: Platform;
    current: string[] | null | undefined;
    pending: string[] | undefined;
    disabled: boolean;
    onChange: (tags: string[] | undefined) => void;
}>) {
    const [input, setInput] = useState("");
    const tags = pending ?? current ?? [];
    const twitch = platform === Platform.Twitch;

    function add() {
        const tag = input.trim().replace(/^#/, "");
        const clean = twitch ? tag.replace(/[^\p{L}\p{N}]/gu, "") : tag;

        if (!clean || tags.some(item => item.toLowerCase() === clean.toLowerCase()) || tags.length >= MAX_TAGS) return;

        onChange([...tags, clean.slice(0, 25)]);
        setInput("");
    }

    return (
        <div className="stream-info__category">
            <span className="stream-info__label">
                Etiquetas {pending ? "(sin guardar)" : current === null ? "(Kick no dice las que tiene)" : ""}
                {pending && (
                    <button
                        type="button"
                        className="stream-info__undo"
                        title="Dejar las etiquetas que tiene"
                        onClick={() => onChange(undefined)}
                    >
                        <X size={12} />
                    </button>
                )}
            </span>

            {tags.length > 0 && (
                <ul className="stream-info__tags">
                    {tags.map(tag => (
                        <li key={tag}>
                            {tag}
                            <button
                                type="button"
                                title="Quitar la etiqueta"
                                aria-label={`Quitar ${tag}`}
                                disabled={disabled}
                                onClick={() => onChange(tags.filter(item => item !== tag))}
                            >
                                <X size={11} />
                            </button>
                        </li>
                    ))}
                </ul>
            )}

            {tags.length < MAX_TAGS && (
                <input
                    className="panel-input panel-text"
                    type="text"
                    value={input}
                    maxLength={25}
                    disabled={disabled}
                    placeholder={twitch ? "Añadir etiqueta (letras y números) y Enter" : "Añadir etiqueta y Enter"}
                    aria-label={`Añadir una etiqueta de ${PLATFORM_LABELS[platform]}`}
                    onChange={event => setInput(event.target.value)}
                    onKeyDown={event => {
                        if (event.key === "Enter" || event.key === ",") {
                            event.preventDefault();
                            add();
                        }
                    }}
                    onBlur={add}
                />
            )}
        </div>
    );
}

/** El buscador de las categorías de Twitch o Kick: la elegida queda pendiente hasta guardar. */
function CategoryPicker({
    platform,
    current,
    selected,
    disabled,
    onSelect
}: Readonly<{
    platform: Platform;
    current: StreamCategory | null | undefined;
    selected: StreamCategory | null;
    disabled: boolean;
    onSelect: (category: StreamCategory | null) => void;
}>) {
    const [query, setQuery] = useState("");
    const [results, setResults] = useState<StreamCategory[]>([]);

    useEffect(() => {
        const text = query.trim();
        if (!text) {
            setResults([]);
            return;
        }

        let active = true;
        const timeout = window.setTimeout(() => {
            apiRequest<StreamCategory[]>(`/api/stream-info/categories?platform=${platform}&q=${encodeURIComponent(text)}`).then(
                found => {
                    if (active) setResults(found);
                },
                () => {
                    if (active) setResults([]);
                }
            );
        }, SEARCH_DELAY);

        return () => {
            active = false;
            window.clearTimeout(timeout);
        };
    }, [platform, query]);

    return (
        <div className="stream-info__category">
            <span className="stream-info__label">
                Categoría: <strong>{selected?.name ?? current?.name ?? "Sin categoría"}</strong>
                {selected && (
                    <button
                        type="button"
                        className="stream-info__undo"
                        title="Dejar la categoría que tiene"
                        onClick={() => onSelect(null)}
                    >
                        <X size={12} />
                    </button>
                )}
            </span>

            <div className="stream-info__search">
                <Search size={14} />

                <input
                    className="panel-input panel-text"
                    type="search"
                    value={query}
                    disabled={disabled}
                    placeholder={`Buscar una categoría de ${PLATFORM_LABELS[platform]}...`}
                    aria-label={`Buscar una categoría de ${PLATFORM_LABELS[platform]}`}
                    onChange={event => setQuery(event.target.value)}
                />
            </div>

            {results.length > 0 && (
                <ul className="stream-info__results">
                    {results.map(category => (
                        <li key={category.id}>
                            <button
                                type="button"
                                onClick={() => {
                                    onSelect(category);
                                    setQuery("");
                                }}
                            >
                                {category.image && (
                                    <img
                                        src={category.image}
                                        alt=""
                                    />
                                )}
                                {category.name}
                            </button>
                        </li>
                    ))}
                </ul>
            )}
        </div>
    );
}

/**
 * El título y la categoría del directo en cada plataforma: el título se cambia a la vez en las elegidas. Lo que una
 * plataforma no deja cambiar desde otra aplicación (la categoría de YouTube, o todo sin los permisos) se abre en su página.
 */
export default function StreamInfoSection() {
    const toast = useToast();

    const [info, setInfo] = useState<StreamInfo | null>(null);
    const [loadError, setLoadError] = useState<string | null>(null);
    const [title, setTitle] = useState("");
    const [targets, setTargets] = useState<Platform[]>([]);
    const [categories, setCategories] = useState<Partial<Record<Platform, StreamCategory>>>({});
    const [tags, setTags] = useState<Partial<Record<Platform, string[]>>>({});
    const [saving, setSaving] = useState(false);

    const load = useCallback(async () => {
        try {
            const result = await apiRequest<StreamInfo>("/api/stream-info");
            const editable = PLATFORMS.filter(platform => blockedReason(platform, result[platform]) === null);

            setInfo(result);
            setLoadError(null);
            setTargets(editable);
            setTitle(editable.map(platform => result[platform].title).find(Boolean) ?? "");
        } catch (error) {
            setLoadError(error instanceof Error ? error.message : "No se ha podido leer la información del directo.");
        }
    }, []);

    useEffect(() => {
        void load();
    }, [load]);

    const limit = Math.min(...targets.map(platform => MAX_TITLE[platform] ?? Infinity));
    const tooLong = Number.isFinite(limit) && title.trim().length > limit;
    const changesTitle = title.trim() !== "" && targets.length > 0;
    const changesCategory = Object.keys(categories).length > 0 || Object.keys(tags).length > 0;

    async function save() {
        setSaving(true);

        try {
            const { results } = await apiRequest<StreamInfoResults>("/api/stream-info", {
                method: "PUT",
                body: {
                    title: changesTitle ? title.trim() : undefined,
                    platforms: targets,
                    categories: Object.fromEntries(
                        Object.entries(categories).map(([platform, category]) => [platform, category.id])
                    ),
                    tags
                }
            });

            const failed = Object.entries(results).filter(([, result]) => result !== true) as [Platform, { error: string }][];
            const done = Object.entries(results)
                .filter(([, result]) => result === true)
                .map(([platform]) => PLATFORM_LABELS[platform as Platform]);

            if (done.length > 0) toast.success({ title: "Directo actualizado", message: done.join(", ") });

            for (const [platform, { error }] of failed) {
                toast.error({ title: `No se pudo cambiar en ${PLATFORM_LABELS[platform]}`, message: error });
            }

            setCategories({});
            setTags({});
            await load();
        } catch (error) {
            toast.error({
                title: "No se pudo actualizar el directo",
                message: error instanceof Error ? error.message : undefined
            });
        } finally {
            setSaving(false);
        }
    }

    if (loadError) return <p className="stream-info__notice">{loadError}</p>;
    if (!info) return <p className="stream-info__notice">Cargando la información del directo...</p>;

    return (
        <>
            <PanelSection
                title="Título del directo"
                description="Se cambia a la vez en las plataformas marcadas."
            >
                <div className="stream-info__title">
                    <input
                        className="panel-input panel-text"
                        type="text"
                        value={title}
                        disabled={saving}
                        placeholder="Título del directo"
                        aria-label="Título del directo"
                        onChange={event => setTitle(event.target.value)}
                    />

                    {Number.isFinite(limit) && (
                        <small className={tooLong ? "stream-info__count stream-info__count--over" : "stream-info__count"}>
                            {title.trim().length}/{limit}
                        </small>
                    )}
                </div>
            </PanelSection>

            <div className="stream-info__platforms">
                {PLATFORMS.map(platform => {
                    const platformInfo = info[platform];
                    const reason = blockedReason(platform, platformInfo);
                    const icon = ICONS[platform];

                    return (
                        <section
                            key={platform}
                            className="stream-info__platform"
                            style={{ "--platform-color": `#${icon.hex}` } as React.CSSProperties}
                        >
                            <h3>
                                <SimpleIconComponent
                                    icon={icon}
                                    color="currentColor"
                                    size={14}
                                />
                                {PLATFORM_LABELS[platform]}
                            </h3>

                            {platformInfo.title && <p className="stream-info__current">{platformInfo.title}</p>}

                            {reason ? (
                                <>
                                    <p className="stream-info__notice">{reason}</p>
                                    {platformInfo.needsReconnect && (
                                        <ReconnectButton
                                            platform={platform}
                                            onConnected={() => void load()}
                                        />
                                    )}
                                    <OpenPage
                                        platform={platform}
                                        link={platformInfo.link}
                                    />
                                </>
                            ) : (
                                <>
                                    <Switch
                                        checked={targets.includes(platform)}
                                        disabled={saving}
                                        label="Cambiar el título aquí"
                                        onChange={checked =>
                                            setTargets(current =>
                                                checked ? [...current, platform] : current.filter(item => item !== platform)
                                            )
                                        }
                                    />

                                    {WITH_CATEGORIES.includes(platform) && (
                                        <TagsEditor
                                            platform={platform}
                                            current={platformInfo.tags}
                                            pending={tags[platform]}
                                            disabled={saving}
                                            onChange={value =>
                                                setTags(current => {
                                                    const next = { ...current };
                                                    if (value) next[platform] = value;
                                                    else delete next[platform];
                                                    return next;
                                                })
                                            }
                                        />
                                    )}

                                    {WITH_CATEGORIES.includes(platform) ? (
                                        <CategoryPicker
                                            platform={platform}
                                            current={platformInfo.category}
                                            selected={categories[platform] ?? null}
                                            disabled={saving}
                                            onSelect={category =>
                                                setCategories(current => {
                                                    const next = { ...current };
                                                    if (category) next[platform] = category;
                                                    else delete next[platform];
                                                    return next;
                                                })
                                            }
                                        />
                                    ) : (
                                        <div className="stream-info__category">
                                            <span className="stream-info__label">La categoría se cambia en YouTube Studio.</span>
                                            <OpenPage
                                                platform={platform}
                                                link={platformInfo.link}
                                            />
                                        </div>
                                    )}
                                </>
                            )}
                        </section>
                    );
                })}
            </div>

            <div className="stream-info__actions">
                <button
                    type="button"
                    className="panel-button"
                    disabled={saving || tooLong || (!changesTitle && !changesCategory)}
                    onClick={() => void save()}
                >
                    {saving ? "Guardando..." : "Guardar cambios"}
                </button>
            </div>
        </>
    );
}
