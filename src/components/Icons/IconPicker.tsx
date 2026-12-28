import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Check, ChevronDown, Search } from "lucide-react";

import {
    siApplemusic,
    siBandcamp,
    siBluesky,
    siBuymeacoffee,
    siCarrd,
    siDiscord,
    siEpicgames,
    siFacebook,
    siGithub,
    siInstagram,
    siKick,
    siKofi,
    siLine,
    siLinktree,
    siMastodon,
    siMessenger,
    siPatreon,
    siPaypal,
    siPinterest,
    siPlaystation,
    siReddit,
    siRumble,
    siSignal,
    siSnapchat,
    siSoundcloud,
    siSpotify,
    siSteam,
    siStreamlabs,
    siTelegram,
    siThreads,
    siTiktok,
    siTumblr,
    siTwitch,
    siVimeo,
    siVk,
    siWhatsapp,
    siX,
    siYoutube,
    siYoutubemusic
} from "simple-icons";

import type { SimpleIcon } from "simple-icons";
import SimpleIconComponent from "@wavyn/core/components/Icons/SimpleIconComponent";
import { t } from "@wavyn/core/i18n";
import type { SocialMediaIcons } from "@/shared/models/SocialMediaSettings";

interface IconOption {
    id: SocialMediaIcons;
    name: string;
    icon: SimpleIcon;
}

interface IconPickerProps {
    value: SocialMediaIcons;
    onChange: (value: SocialMediaIcons) => void;
    disabled?: boolean;
}

export const ICON_OPTIONS: IconOption[] = [
    // Streaming
    { id: "twitch", name: "Twitch", icon: siTwitch },
    { id: "kick", name: "Kick", icon: siKick },
    { id: "youtube", name: "YouTube", icon: siYoutube },
    { id: "rumble", name: "Rumble", icon: siRumble },
    // Redes sociales
    { id: "instagram", name: "Instagram", icon: siInstagram },
    { id: "tiktok", name: "TikTok", icon: siTiktok },
    { id: "x", name: "X", icon: siX },
    { id: "bluesky", name: "Bluesky", icon: siBluesky },
    { id: "threads", name: "Threads", icon: siThreads },
    { id: "facebook", name: "Facebook", icon: siFacebook },
    { id: "mastodon", name: "Mastodon", icon: siMastodon },
    { id: "snapchat", name: "Snapchat", icon: siSnapchat },
    { id: "reddit", name: "Reddit", icon: siReddit },
    { id: "tumblr", name: "Tumblr", icon: siTumblr },
    { id: "pinterest", name: "Pinterest", icon: siPinterest },
    { id: "vk", name: "VK", icon: siVk },
    // Mensajería y comunidad
    { id: "discord", name: "Discord", icon: siDiscord },
    { id: "whatsapp", name: "WhatsApp", icon: siWhatsapp },
    { id: "telegram", name: "Telegram", icon: siTelegram },
    { id: "signal", name: "Signal", icon: siSignal },
    { id: "messenger", name: "Messenger", icon: siMessenger },
    { id: "line", name: "LINE", icon: siLine },
    // Apoyo y donaciones
    { id: "patreon", name: "Patreon", icon: siPatreon },
    { id: "kofi", name: "Ko-fi", icon: siKofi },
    { id: "paypal", name: "PayPal", icon: siPaypal },
    { id: "buymeacoffee", name: "Buy Me a Coffee", icon: siBuymeacoffee },
    { id: "streamlabs", name: "Streamlabs", icon: siStreamlabs },
    // Enlaces
    { id: "linktree", name: "Linktree", icon: siLinktree },
    { id: "carrd", name: "Carrd", icon: siCarrd },
    // Música
    { id: "spotify", name: "Spotify", icon: siSpotify },
    { id: "applemusic", name: "Apple Music", icon: siApplemusic },
    { id: "youtubemusic", name: "YouTube Music", icon: siYoutubemusic },
    { id: "soundcloud", name: "SoundCloud", icon: siSoundcloud },
    { id: "bandcamp", name: "Bandcamp", icon: siBandcamp },
    // Videojuegos
    { id: "steam", name: "Steam", icon: siSteam },
    { id: "playstation", name: "PlayStation", icon: siPlaystation },
    { id: "epicgames", name: "Epic Games", icon: siEpicgames },
    // Otros
    { id: "github", name: "GitHub", icon: siGithub },
    { id: "vimeo", name: "Vimeo", icon: siVimeo }
];

interface IconPickerProps {
    value: SocialMediaIcons;
    onChange: (value: SocialMediaIcons) => void;
    disabled?: boolean;
}

interface Position {
    top: number;
    left: number;
    width: number;
    maxHeight: number;
    placement: "above" | "below";
}

export default function IconPicker({ value, onChange, disabled = false }: Readonly<IconPickerProps>) {
    const [open, setOpen] = useState(false);
    const [query, setQuery] = useState("");
    const [position, setPosition] = useState<Position | null>(null);
    const [mounted, setMounted] = useState(false);

    const rootRef = useRef<HTMLDivElement>(null);
    const triggerRef = useRef<HTMLButtonElement>(null);
    const popoverRef = useRef<HTMLDivElement>(null);
    const searchRef = useRef<HTMLInputElement>(null);

    const selected = ICON_OPTIONS.find(icon => icon.id === value);

    const filteredIcons = useMemo(() => {
        const normalizedQuery = query.trim().toLowerCase();

        if (!normalizedQuery) return ICON_OPTIONS;

        return ICON_OPTIONS.filter(
            icon => icon.name.toLowerCase().includes(normalizedQuery) || icon.id.toLowerCase().includes(normalizedQuery)
        );
    }, [query]);

    useEffect(() => {
        setMounted(true);
    }, []);

    const updatePosition = useCallback(() => {
        const trigger = triggerRef.current;

        if (!trigger) return;

        const rect = trigger.getBoundingClientRect();
        const viewportWidth = window.innerWidth;
        const viewportHeight = window.innerHeight;

        const margin = 12;
        const gap = 7;
        const preferredWidth = Math.min(340, viewportWidth - margin * 2);
        const availableBelow = viewportHeight - rect.bottom - gap - margin;
        const availableAbove = rect.top - gap - margin;

        const placement = availableBelow >= 250 || availableBelow >= availableAbove ? "below" : "above";

        const maxHeight = Math.max(120, Math.min(340, placement === "below" ? availableBelow : availableAbove));

        const left = Math.max(margin, Math.min(rect.left, viewportWidth - preferredWidth - margin));

        const top = placement === "below" ? rect.bottom + gap : Math.max(margin, rect.top - gap - maxHeight);

        setPosition({
            top,
            left,
            width: Math.min(preferredWidth, viewportWidth - margin * 2),
            maxHeight,
            placement
        });
    }, []);

    useEffect(() => {
        if (!open || !mounted) return;

        updatePosition();

        const handleOutsidePointer = (event: PointerEvent) => {
            const target = event.target as Node;

            if (!rootRef.current?.contains(target) && !popoverRef.current?.contains(target)) {
                setOpen(false);
            }
        };

        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === "Escape") {
                setOpen(false);
                triggerRef.current?.focus();
            }
        };

        const handleScroll = () => updatePosition();

        document.addEventListener("pointerdown", handleOutsidePointer);
        document.addEventListener("keydown", handleKeyDown);
        window.addEventListener("resize", handleScroll);
        window.addEventListener("scroll", handleScroll, true);

        const frame = window.requestAnimationFrame(() => {
            searchRef.current?.focus();
        });

        return () => {
            document.removeEventListener("pointerdown", handleOutsidePointer);
            document.removeEventListener("keydown", handleKeyDown);
            window.removeEventListener("resize", handleScroll);
            window.removeEventListener("scroll", handleScroll, true);
            window.cancelAnimationFrame(frame);
        };
    }, [open, mounted, updatePosition]);

    function selectIcon(icon: IconOption) {
        onChange(icon.id as SocialMediaIcons);
        setOpen(false);
        setQuery("");
    }

    function togglePicker() {
        if (disabled) return;

        if (open) {
            setOpen(false);
            return;
        }

        updatePosition();
        setOpen(true);
    }

    return (
        <div
            className="icon-picker"
            ref={rootRef}
        >
            <button
                ref={triggerRef}
                type="button"
                className={`icon-picker__trigger ${open ? "icon-picker__trigger--open" : ""}`}
                onClick={togglePicker}
                disabled={disabled}
                aria-expanded={open}
                aria-haspopup="dialog"
            >
                {selected ? (
                    <>
                        <SimpleIconComponent
                            icon={selected.icon}
                            size={20}
                        />
                        <span>{selected.name}</span>
                    </>
                ) : (
                    <span className="icon-picker__placeholder">{value || t("app.iconPicker.selectIcon")}</span>
                )}

                <ChevronDown
                    size={15}
                    className="icon-picker__chevron"
                />
            </button>

            {open &&
                mounted &&
                position &&
                createPortal(
                    <div
                        ref={popoverRef}
                        className={`icon-picker__popover icon-picker__popover--${position.placement}`}
                        role="dialog"
                        aria-label={t("app.iconPicker.selectIcon")}
                        style={{
                            position: "fixed",
                            top: position.top,
                            left: position.left,
                            width: position.width,
                            maxHeight: position.maxHeight,
                            zIndex: 99999
                        }}
                    >
                        <div className="icon-picker__search">
                            <Search
                                size={15}
                                aria-hidden="true"
                            />

                            <input
                                ref={searchRef}
                                type="text"
                                value={query}
                                onChange={event => setQuery(event.target.value)}
                                placeholder={t("app.iconPicker.searchForAnIcon")}
                                aria-label={t("app.iconPicker.searchForAnIcon2")}
                                autoComplete="off"
                                spellCheck={false}
                            />
                        </div>

                        <div className="icon-picker__grid">
                            {filteredIcons.map(icon => {
                                const isSelected = icon.id === value;

                                return (
                                    <button
                                        key={icon.id}
                                        type="button"
                                        className={`icon-picker__option ${isSelected ? "icon-picker__option--selected" : ""}`}
                                        onClick={() => selectIcon(icon)}
                                        aria-pressed={isSelected}
                                        title={icon.name}
                                    >
                                        <SimpleIconComponent
                                            icon={icon.icon}
                                            size={24}
                                        />
                                        <span>{icon.name}</span>

                                        {isSelected && (
                                            <Check
                                                size={13}
                                                className="icon-picker__check"
                                            />
                                        )}
                                    </button>
                                );
                            })}

                            {filteredIcons.length === 0 && (
                                <p className="icon-picker__empty">{t("app.iconPicker.noIconsFound")}</p>
                            )}
                        </div>
                    </div>,
                    document.body
                )}
        </div>
    );
}
