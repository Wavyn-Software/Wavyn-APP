// src/components/MultiChat/StreamInfoSection.tsx

import { ExternalLink, X } from "lucide-react";
import { type CSSProperties, type KeyboardEvent, useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { type SimpleIcon, siKick, siTwitch, siYoutube } from "simple-icons";

import SimpleIconComponent from "@wavyn/core/components/Icons/SimpleIconComponent";
import ReconnectButton from "@/components/Layout/ReconnectButton";
import { useToast } from "@wavyn/core/toast/ToastContext";
import useDropdownPosition from "@wavyn/core/hooks/useDropdownPosition";
import { apiRequest } from "@wavyn/core/lib/api";
import openExternal from "@/lib/openExternal";

import type { PlatformStreamInfo, StreamCategory, StreamInfo, StreamInfoResults } from "@/shared/models/StreamInfo";
import { PLATFORM_LABELS, Platform } from "@wavyn/core/shared/Platform";

const PLATFORMS = [Platform.Twitch, Platform.Kick, Platform.YouTube];

/** Las que tienen categorías en su API (YouTube, solo el título). */
const WITH_CATEGORIES = [Platform.Twitch, Platform.Kick];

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

const SEARCH_DELAY = 300;
const MAX_RESULTS = 8;

/** Una categoría encontrada, con su versión de cada plataforma (mismo nombre). */
interface FoundCategory {
    name: string;
    byPlatform: Partial<Record<Platform, StreamCategory>>;
}

const color = (platform: Platform) => `#${ICONS[platform].hex}`;

/** Por qué no se puede cambiar desde Wavyn (y se abre su página), o null si se puede. */
function blockedReason(platform: Platform, info: PlatformStreamInfo | undefined): string | null {
    if (!info?.connected) return "No está conectada en Wavyn.";
    if (info.needsReconnect) return "A la cuenta le faltan permisos para cambiarlo desde aquí.";
    if (info.error) return info.error;
    if (platform === Platform.YouTube && !info.live) return "No hay ningún directo en emisión ni programado.";

    return null;
}

/** La portada de una categoría, con el borde del color de su plataforma. */
function Cover({ platform, category }: Readonly<{ platform: Platform; category?: StreamCategory }>) {
    if (!category?.image) return null;

    return (
        <span
            className="stream-info__cover"
            style={{ "--platform-color": color(platform) } as CSSProperties}
            title={PLATFORM_LABELS[platform]}
        >
            <img
                src={category.image}
                alt=""
            />
        </span>
    );
}

/** Los interruptores de las plataformas a la izquierda del campo: en cuáles se cambia. */
function PlatformToggles({
    platforms,
    active,
    blocked,
    disabled,
    onToggle
}: Readonly<{
    platforms: Platform[];
    active: Platform[];
    blocked: (platform: Platform) => string | null;
    disabled: boolean;
    onToggle: (platform: Platform) => void;
}>) {
    return (
        <div className="stream-info__toggles">
            {platforms.map(platform => {
                const reason = blocked(platform);
                const on = active.includes(platform) && reason === null;

                return (
                    <button
                        key={platform}
                        type="button"
                        className={`stream-info__toggle${on ? " stream-info__toggle--active" : ""}`}
                        style={{ "--platform-color": color(platform) } as CSSProperties}
                        aria-pressed={on}
                        aria-label={PLATFORM_LABELS[platform]}
                        title={reason ?? `${on ? "No cambiarlo" : "Cambiarlo"} en ${PLATFORM_LABELS[platform]}`}
                        disabled={disabled || reason !== null}
                        onClick={() => onToggle(platform)}
                    >
                        <SimpleIconComponent
                            icon={ICONS[platform]}
                            color={on ? color(platform) : "currentColor"}
                            size={14}
                        />
                    </button>
                );
            })}
        </div>
    );
}

/**
 * El título y la categoría del directo, como los comandos: un campo para el título y otro para la categoría (con
 * autocompletado), y a su izquierda las plataformas en las que se cambian.
 */
export default function StreamInfoSection() {
    const toast = useToast();

    const [info, setInfo] = useState<StreamInfo | null>(null);
    const [loadError, setLoadError] = useState<string | null>(null);
    const [saving, setSaving] = useState(false);

    const [title, setTitle] = useState("");
    const [titleTargets, setTitleTargets] = useState<Platform[]>([]);

    const [categoryTargets, setCategoryTargets] = useState<Platform[]>([]);
    const [query, setQuery] = useState("");
    const [found, setFound] = useState<FoundCategory[]>([]);
    const [chosen, setChosen] = useState<FoundCategory | null>(null);
    const [highlighted, setHighlighted] = useState(0);
    const [listOpen, setListOpen] = useState(false);

    // Las sugerencias, en el desplegable de Wavyn (en un portal, pegado al campo)
    const categoryFieldRef = useRef<HTMLDivElement>(null);
    const suggestionsRef = useRef<HTMLDivElement>(null);

    const load = useCallback(async () => {
        try {
            const result = await apiRequest<StreamInfo>("/api/stream-info");
            const editable = PLATFORMS.filter(platform => blockedReason(platform, result[platform]) === null);

            setInfo(result);
            setLoadError(null);
            setTitleTargets(editable);
            setCategoryTargets(editable.filter(platform => WITH_CATEGORIES.includes(platform)));
            setTitle(editable.map(platform => result[platform].title).find(Boolean) ?? "");
        } catch (error) {
            setLoadError(error instanceof Error ? error.message : "No se ha podido leer la información del directo.");
        }
    }, []);

    useEffect(() => {
        void load();
    }, [load]);

    const blocked = (platform: Platform) => (info ? blockedReason(platform, info[platform]) : "Cargando...");

    const activeTitle = titleTargets.filter(platform => blocked(platform) === null);
    const activeCategory = categoryTargets.filter(platform => blocked(platform) === null);
    const searchKey = activeCategory.join(",");

    // Las categorías de las plataformas marcadas, juntas las del mismo nombre
    useEffect(() => {
        const text = query.trim();
        if (!text || chosen) {
            setFound([]);
            return;
        }

        let active = true;
        const timeout = window.setTimeout(() => {
            const searched = searchKey.split(",").filter(Boolean) as Platform[];

            void Promise.all(
                searched.map(platform =>
                    apiRequest<StreamCategory[]>(
                        `/api/stream-info/categories?platform=${platform}&q=${encodeURIComponent(text)}`
                    ).then(
                        categories => [platform, categories] as const,
                        () => [platform, [] as StreamCategory[]] as const
                    )
                )
            ).then(results => {
                if (!active) return;

                const byName = new Map<string, FoundCategory>();
                for (const [platform, categories] of results) {
                    for (const category of categories) {
                        const key = category.name.toLowerCase();
                        const entry = byName.get(key) ?? { name: category.name, byPlatform: {} };
                        entry.byPlatform[platform] = category;
                        byName.set(key, entry);
                    }
                }

                setFound([...byName.values()].slice(0, MAX_RESULTS));
                setHighlighted(0);
            });
        }, SEARCH_DELAY);

        return () => {
            active = false;
            window.clearTimeout(timeout);
        };
    }, [query, chosen, searchKey]);

    const limit = Math.min(...activeTitle.map(platform => MAX_TITLE[platform] ?? Infinity));
    const tooLong = Number.isFinite(limit) && title.trim().length > limit;
    const titleChanges = activeTitle.filter(platform => title.trim() !== "" && title.trim() !== info?.[platform].title);
    const categoryChanges = chosen ? activeCategory.filter(platform => chosen.byPlatform[platform]) : [];
    const missing = chosen ? activeCategory.filter(platform => !chosen.byPlatform[platform]) : [];

    function toggle(setter: typeof setTitleTargets, platform: Platform) {
        setter(current => (current.includes(platform) ? current.filter(item => item !== platform) : [...current, platform]));
    }

    const suggestionsOpen = listOpen && found.length > 0;
    const suggestionsStyle = useDropdownPosition(suggestionsOpen, categoryFieldRef, suggestionsRef);

    function choose(category: FoundCategory) {
        setChosen(category);
        setQuery(category.name);
        setListOpen(false);
    }

    function handleCategoryKeys(event: KeyboardEvent<HTMLInputElement>) {
        if (!listOpen || found.length === 0) return;

        if (event.key === "ArrowDown" || event.key === "ArrowUp") {
            event.preventDefault();
            const step = event.key === "ArrowDown" ? 1 : -1;
            setHighlighted(index => (index + step + found.length) % found.length);
        } else if (event.key === "Enter" || event.key === "Tab") {
            event.preventDefault();
            choose(found[Math.min(highlighted, found.length - 1)]);
        } else if (event.key === "Escape") {
            setListOpen(false);
        }
    }

    async function save() {
        setSaving(true);

        try {
            const { results } = await apiRequest<StreamInfoResults>("/api/stream-info", {
                method: "PUT",
                body: {
                    title: titleChanges.length > 0 ? title.trim() : undefined,
                    platforms: titleChanges,
                    categories: Object.fromEntries(categoryChanges.map(platform => [platform, chosen?.byPlatform[platform]?.id]))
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

            setChosen(null);
            setQuery("");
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

    const connected = PLATFORMS.filter(platform => info[platform].connected);
    const categoryPlatforms = connected.filter(platform => WITH_CATEGORIES.includes(platform));
    const blockedPlatforms = connected.filter(platform => blocked(platform) !== null);

    if (connected.length === 0) {
        return (
            <p className="stream-info__notice">Conecta Twitch, Kick o YouTube en el inicio de Wavyn para cambiar el directo.</p>
        );
    }

    return (
        <div className="stream-info">
            <div className="stream-info__row">
                <span className="stream-info__row-label">Título</span>

                <div className="stream-info__field">
                    <PlatformToggles
                        platforms={connected}
                        active={titleTargets}
                        blocked={blocked}
                        disabled={saving}
                        onToggle={platform => toggle(setTitleTargets, platform)}
                    />

                    <input
                        type="text"
                        value={title}
                        disabled={saving || activeTitle.length === 0}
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
            </div>

            {categoryPlatforms.length > 0 && (
                <div className="stream-info__row">
                    <span className="stream-info__row-label">Categoría</span>

                    <div
                        ref={categoryFieldRef}
                        className="stream-info__field"
                    >
                        <PlatformToggles
                            platforms={categoryPlatforms}
                            active={categoryTargets}
                            blocked={blocked}
                            disabled={saving}
                            onToggle={platform => toggle(setCategoryTargets, platform)}
                        />

                        {chosen &&
                            WITH_CATEGORIES.map(platform => (
                                <Cover
                                    key={platform}
                                    platform={platform}
                                    category={chosen.byPlatform[platform]}
                                />
                            ))}

                        <input
                            type="text"
                            value={query}
                            disabled={saving || activeCategory.length === 0}
                            placeholder="Buscar una categoría..."
                            aria-label="Categoría del directo"
                            role="combobox"
                            aria-expanded={suggestionsOpen}
                            onChange={event => {
                                setQuery(event.target.value);
                                setChosen(null);
                                setListOpen(true);
                            }}
                            onFocus={() => setListOpen(true)}
                            onBlur={() => setListOpen(false)}
                            onKeyDown={handleCategoryKeys}
                        />

                        {chosen && (
                            <button
                                type="button"
                                className="stream-info__undo"
                                title="Dejar la categoría que tiene"
                                aria-label="Dejar la categoría que tiene"
                                onClick={() => {
                                    setChosen(null);
                                    setQuery("");
                                }}
                            >
                                <X size={13} />
                            </button>
                        )}

                        {suggestionsOpen &&
                            suggestionsStyle &&
                            createPortal(
                                <div
                                    ref={suggestionsRef}
                                    className="form-select-dropdown"
                                    style={suggestionsStyle}
                                >
                                    <div
                                        className="form-select-options"
                                        role="listbox"
                                    >
                                        {found.map((category, index) => (
                                            <button
                                                key={category.name}
                                                type="button"
                                                role="option"
                                                aria-selected={index === highlighted}
                                                className={`form-select-option ${index === highlighted ? "form-select-option--selected" : ""}`}
                                                onMouseDown={event => event.preventDefault()}
                                                onMouseEnter={() => setHighlighted(index)}
                                                onClick={() => choose(category)}
                                            >
                                                <span className="form-select-option-header">
                                                    {WITH_CATEGORIES.map(platform => (
                                                        <Cover
                                                            key={platform}
                                                            platform={platform}
                                                            category={category.byPlatform[platform]}
                                                        />
                                                    ))}

                                                    <span className="form-select-option-label">{category.name}</span>
                                                </span>
                                            </button>
                                        ))}
                                    </div>
                                </div>,
                                document.body
                            )}
                    </div>
                </div>
            )}

            {chosen && missing.length > 0 && (
                <p className="stream-info__notice">
                    «{chosen.name}» no está en {missing.map(platform => PLATFORM_LABELS[platform]).join(" ni ")}: allí no se
                    cambia la categoría.
                </p>
            )}

            <ul className="stream-info__now">
                {connected.map(platform => {
                    const now = info[platform];

                    return (
                        <li key={platform}>
                            <SimpleIconComponent
                                icon={ICONS[platform]}
                                color={color(platform)}
                                size={13}
                            />
                            <span>{now.title || "Sin título"}</span>
                            {now.category && <small>{now.category.name}</small>}
                        </li>
                    );
                })}
            </ul>

            {blockedPlatforms.map(platform => {
                const link = info[platform].link;

                return (
                    <div
                        key={platform}
                        className="stream-info__blocked"
                    >
                        <p className="stream-info__notice">{blocked(platform)}</p>
                        {info[platform].needsReconnect && (
                            <ReconnectButton
                                platform={platform}
                                onConnected={() => void load()}
                            />
                        )}
                        {link && (
                            <button
                                type="button"
                                className="panel-button"
                                onClick={() => void openExternal(link)}
                            >
                                Abrir {platform === Platform.YouTube ? "YouTube Studio" : PLATFORM_LABELS[platform]}
                                <ExternalLink size={13} />
                            </button>
                        )}
                    </div>
                );
            })}

            <div className="stream-info__actions">
                <button
                    type="button"
                    className="panel-button"
                    disabled={saving || tooLong || (titleChanges.length === 0 && categoryChanges.length === 0)}
                    onClick={() => void save()}
                >
                    {saving ? "Guardando..." : "Guardar cambios"}
                </button>
            </div>
        </div>
    );
}
