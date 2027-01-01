import { useEffect, useMemo, useReducer, useRef, useState } from "react";

import { createPortal } from "react-dom";

import { Check, ChevronDown, Search, Type } from "lucide-react";

import { SkeletonList } from "@wavyn/core/components/ui/Skeleton";

import useDropdownPosition from "@wavyn/core/hooks/useDropdownPosition";
import { t } from "@wavyn/core/i18n";
import useFonts from "@/hooks/useFonts";
import openExternal from "@/lib/openExternal";
import { getFontPreview, loadFontPreview } from "@/lib/fontPreview";

interface Props {
    fontId: string;
    fontFamily: string;
    onChange(fontId: string, fontFamily: string, fontWeights: number[]): void;
}

const SYSTEM_FONTS = ["Arial", "Verdana", "Georgia", "Times New Roman", "Trebuchet MS", "Courier New"];
const SYSTEM_FONT_WEIGHTS = [400, 600, 700, 800];

/**
 * Las que no vienen con Windows: su licencia no deja incluirlas en Wavyn, y cada uno tiene que instalarlas. La familia se
 * guarda con comillas, porque en el CSS un nombre con «&» no vale sin ellas.
 */
const EXTRA_FONTS = [
    // La de la pantalla de un teléfono antiguo: muy buena para los temporizadores
    { family: '"LCD AT&T Phone"', name: "LCD AT&T Phone", weights: [400], url: "https://www.dafont.com/lcd-at-t-phone.font" }
];

/**
 * Las de internet que salen también arriba, con las del sistema. DSEG7 es la de los relojes digitales: el 1 ocupa lo mismo
 * que los demás números, y el tiempo no baila al cambiar.
 */
const TIMER_FONT_IDS = ["dseg7-classic"];

/** La separación (% del tamaño) con la que mejor se ve cada una: las cifras de DSEG7 vienen muy separadas. */
export const getFontSpacing = (fontId: string) => (fontId === "dseg7-classic" ? -9 : 0);

const withoutQuotes = (family: string) => family.replaceAll('"', "");

/** Si una tipografía está instalada en este equipo. */
const isInstalled = (name: string) =>
    new FontFace("wavyn-installed", `local("${name}")`).load().then(
        () => true,
        () => false
    );

export function getSystemFontWeights(family: string): number[] {
    return EXTRA_FONTS.find(font => font.family === family)?.weights ?? SYSTEM_FONT_WEIGHTS;
}

export function isSystemFont(fontId: string): boolean {
    return !fontId || fontId === "default";
}

export default function FontSelector({ fontId, fontFamily, onChange }: Readonly<Props>) {
    const { fonts, loading, error } = useFonts();

    const [open, setOpen] = useState(false);
    const [search, setSearch] = useState("");

    const containerRef = useRef<HTMLDivElement>(null);
    const triggerRef = useRef<HTMLButtonElement>(null);
    const dropdownRef = useRef<HTMLDivElement>(null);
    const searchRef = useRef<HTMLInputElement>(null);
    const listRef = useRef<HTMLDivElement>(null);

    // Se vuelve a pintar cuando termina de cargar la vista previa de alguna tipografía.
    const [, onPreviewLoaded] = useReducer((count: number) => count + 1, 0);

    const fontsById = useMemo(() => new Map(fonts.map(font => [font.id, font])), [fonts]);

    const dropdownStyle = useDropdownPosition(open, triggerRef, dropdownRef);
    // La lista no está en la página hasta que se sabe su posición.
    const positioned = Boolean(dropdownStyle);

    const filteredSystemFonts = useMemo(() => {
        const value = search.trim().toLowerCase();

        return [...SYSTEM_FONTS, ...EXTRA_FONTS.map(font => font.family)].filter(family => family.toLowerCase().includes(value));
    }, [search]);

    /** De las que no vienen con Windows, las que no están. */
    const [missing, setMissing] = useState<ReadonlySet<string>>(() => new Set());

    // Cada vez que se abre: se puede haber instalado entretanto
    useEffect(() => {
        if (!open) return;

        let active = true;

        void Promise.all(EXTRA_FONTS.map(async ({ family, name }) => ((await isInstalled(name)) ? [] : [family]))).then(
            families => active && setMissing(new Set(families.flat()))
        );

        return () => {
            active = false;
        };
    }, [open]);

    const filteredFonts = useMemo(() => {
        const value = search.trim().toLowerCase();

        if (!value) {
            return fonts;
        }

        return fonts.filter(font => font.family.toLowerCase().includes(value));
    }, [fonts, search]);

    const timerFonts = filteredFonts.filter(font => TIMER_FONT_IDS.includes(font.id));

    /*
     * Vista previa de la tipografía seleccionada en el botón.
     */
    useEffect(() => {
        const font = fontsById.get(fontId);

        if (font && !getFontPreview(font.id)) {
            void loadFontPreview(font).then(family => family && onPreviewLoaded());
        }
    }, [fontId, fontsById]);

    /*
     * Vista previa de las tipografías de la lista: solo se cargan las que
     * se ven (con margen para que al desplazarse ya estén listas).
     */
    useEffect(() => {
        const list = listRef.current;

        if (!open || !list) {
            return;
        }

        const observer = new IntersectionObserver(
            entries => {
                for (const entry of entries) {
                    if (!entry.isIntersecting) {
                        continue;
                    }

                    observer.unobserve(entry.target);

                    const font = fontsById.get((entry.target as HTMLElement).dataset.fontId ?? "");

                    if (font) {
                        void loadFontPreview(font).then(family => family && onPreviewLoaded());
                    }
                }
            },
            { root: list, rootMargin: "200px 0px" }
        );

        for (const element of list.querySelectorAll<HTMLElement>("[data-font-id]")) {
            if (!getFontPreview(element.dataset.fontId ?? "")) {
                observer.observe(element);
            }
        }

        return () => observer.disconnect();
    }, [open, positioned, filteredFonts, fontsById]);

    /*
     * Enfoca la búsqueda al abrir.
     */
    useEffect(() => {
        if (!open) {
            return;
        }

        const frame = requestAnimationFrame(() => {
            searchRef.current?.focus();
        });

        return () => cancelAnimationFrame(frame);
    }, [open]);

    /*
     * Cierra al pulsar fuera tanto del selector como
     * del dropdown que ahora está en document.body.
     */
    useEffect(() => {
        if (!open) {
            return;
        }

        function handlePointerDown(event: PointerEvent) {
            const target = event.target as Node;

            if (containerRef.current?.contains(target) || dropdownRef.current?.contains(target)) {
                return;
            }

            setOpen(false);
            setSearch("");
        }

        document.addEventListener("pointerdown", handlePointerDown);

        return () => {
            document.removeEventListener("pointerdown", handlePointerDown);
        };
    }, [open]);

    function selectFont(id: string, family: string, weights: number[] = []) {
        onChange(id, family, weights);
        setOpen(false);
        setSearch("");
    }

    const dropdown =
        open && dropdownStyle && typeof document !== "undefined"
            ? createPortal(
                  <div
                      ref={dropdownRef}
                      className="font-selector-dropdown"
                      style={dropdownStyle}
                  >
                      <div className="font-selector-search">
                          <Search size={14} />

                          <input
                              ref={searchRef}
                              type="search"
                              placeholder={t("app.fontSelector.searchForAFont")}
                              value={search}
                              onChange={event => setSearch(event.target.value)}
                          />
                      </div>

                      <div
                          ref={listRef}
                          className="font-selector-list"
                          role="listbox"
                      >
                          {(filteredSystemFonts.length > 0 || timerFonts.length > 0) && (
                              <>
                                  <div className="font-selector-section">{t("app.fontSelector.systemFonts")}</div>

                                  {filteredSystemFonts.map(family => {
                                      const selected = isSystemFont(fontId) && fontFamily === family;
                                      const url = missing.has(family)
                                          ? EXTRA_FONTS.find(font => font.family === family)?.url
                                          : undefined;

                                      return (
                                          <button
                                              key={family}
                                              type="button"
                                              role="option"
                                              aria-selected={selected}
                                              className={`font-selector-option ${
                                                  selected ? "font-selector-option--selected" : ""
                                              }`}
                                              title={url && t("app.fontSelector.downloadHint")}
                                              onClick={() =>
                                                  url
                                                      ? void openExternal(url)
                                                      : selectFont("", family, getSystemFontWeights(family))
                                              }
                                          >
                                              <div className="font-selector-option-content">
                                                  <span
                                                      style={{
                                                          fontFamily: family
                                                      }}
                                                  >
                                                      {withoutQuotes(family)}
                                                  </span>

                                                  <small>
                                                      {t(url ? "app.fontSelector.download" : "app.fontSelector.system")}
                                                  </small>
                                              </div>

                                              {selected && <Check size={14} />}
                                          </button>
                                      );
                                  })}

                                  {timerFonts.map(font => {
                                      const selected = fontId === font.id;
                                      const preview = getFontPreview(font.id);

                                      return (
                                          <button
                                              key={font.id}
                                              type="button"
                                              role="option"
                                              aria-selected={selected}
                                              className={`font-selector-option ${
                                                  selected ? "font-selector-option--selected" : ""
                                              }`}
                                              onClick={() => selectFont(font.id, font.family, font.weights)}
                                              data-font-id={font.id}
                                          >
                                              <div className="font-selector-option-content">
                                                  <span>
                                                      {font.family}{" "}
                                                      {preview && <b style={{ fontFamily: `"${preview}"` }}>01:12:11</b>}
                                                  </span>

                                                  <small>{t("app.fontSelector.forTimers")}</small>
                                              </div>

                                              {selected && <Check size={14} />}
                                          </button>
                                      );
                                  })}
                              </>
                          )}

                          {!loading && filteredFonts.length > 0 && (
                              <>
                                  <div className="font-selector-section">Google Fonts</div>

                                  {filteredFonts.map(font => {
                                      const selected = fontId === font.id;
                                      const preview = getFontPreview(font.id);

                                      return (
                                          <button
                                              key={font.id}
                                              type="button"
                                              role="option"
                                              aria-selected={selected}
                                              className={`font-selector-option ${
                                                  selected ? "font-selector-option--selected" : ""
                                              }`}
                                              onClick={() => selectFont(font.id, font.family, font.weights)}
                                              data-font-id={font.id}
                                          >
                                              <div className="font-selector-option-content">
                                                  <span style={preview ? { fontFamily: `"${preview}", sans-serif` } : undefined}>
                                                      {font.family}
                                                  </span>

                                                  <small>{font.category}</small>
                                              </div>

                                              {selected && <Check size={14} />}
                                          </button>
                                      );
                                  })}
                              </>
                          )}

                          {loading && (
                              <SkeletonList
                                  count={5}
                                  height={34}
                                  className="font-selector-skeleton"
                              />
                          )}

                          {!loading && !error && filteredSystemFonts.length === 0 && filteredFonts.length === 0 && (
                              <div className="font-selector-message">{t("app.fontSelector.noFontsFound")}</div>
                          )}

                          {error && <div className="font-selector-message font-selector-message--error">{error}</div>}
                      </div>
                  </div>,
                  document.body
              )
            : null;

    return (
        <>
            <div
                ref={containerRef}
                className={`font-selector ${open ? "font-selector--open" : ""}`}
            >
                <button
                    ref={triggerRef}
                    type="button"
                    className="font-selector-trigger"
                    aria-haspopup="listbox"
                    aria-expanded={open}
                    onClick={() => {
                        setOpen(!open);
                        setSearch("");
                    }}
                >
                    <div className="font-selector-trigger-icon">
                        <Type size={15} />
                    </div>

                    <span
                        className="font-selector-trigger-value"
                        style={{
                            fontFamily: getFontPreview(fontId) ? `"${getFontPreview(fontId)}", "${fontFamily}"` : fontFamily
                        }}
                    >
                        {withoutQuotes(fontFamily)}
                    </span>

                    <ChevronDown
                        size={15}
                        className="font-selector-trigger-chevron"
                    />
                </button>
            </div>

            {dropdown}
        </>
    );
}
