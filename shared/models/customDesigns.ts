// shared/models/customDesigns.ts

import { t } from "@wavyn/core/i18n";

export interface CustomCode {
    html: string;
    css: string;
    js: string;
}

export interface CustomDesign extends CustomCode {
    id: string;
    /** Vacío: se muestra su número. */
    name: string;
}

/**
 * El código personalizado con sus diseños guardados. `html`, `css` y `js` son siempre los del diseño elegido: es lo único
 * que leen los overlays y las alertas. Sin `designs`, solo hay uno.
 */
export interface CustomDesigns extends CustomCode {
    designs?: CustomDesign[];
    designId?: string;
}

/** Lo que cambia en los ajustes al elegir, crear, editar o borrar un diseño. */
export type CustomDesignsChange = Partial<CustomDesigns>;

const FIRST_ID = "default";

const code = ({ html, css, js }: CustomCode): CustomCode => ({ html, css, js });

const pick = (designs: CustomDesign[], design: CustomDesign): CustomDesignsChange => ({
    ...code(design),
    designs,
    designId: design.id
});

/** Los diseños guardados: siempre hay al menos uno, el del código actual. */
export function getDesigns(custom: CustomDesigns): { designs: CustomDesign[]; current: CustomDesign } {
    const saved = Array.isArray(custom.designs) ? custom.designs : [];

    if (saved.length === 0) {
        const only = { id: FIRST_ID, name: "", ...code(custom) };

        return { designs: [only], current: only };
    }

    const id = (saved.find(design => design.id === custom.designId) ?? saved[0]).id;
    const designs = saved.map(design => (design.id === id ? { ...design, ...code(custom) } : design));

    return { designs, current: designs.find(design => design.id === id) ?? designs[0] };
}

/** El nombre de un diseño o, sin él, su número. */
export const getDesignName = (design: CustomDesign, designs: readonly CustomDesign[]) =>
    design.name.trim() || t("app.customDesigns.design", { number: designs.findIndex(({ id }) => id === design.id) + 1 });

export function selectDesign(custom: CustomDesigns, id: string): CustomDesignsChange {
    const { designs, current } = getDesigns(custom);

    return pick(designs, designs.find(design => design.id === id) ?? current);
}

/** Añade un diseño y lo elige. */
export function addDesign(custom: CustomDesigns, design: CustomDesign): CustomDesignsChange {
    return pick([...getDesigns(custom).designs, design], design);
}

export function renameDesign(custom: CustomDesigns, name: string): CustomDesignsChange {
    const { designs, current } = getDesigns(custom);
    const renamed = { ...current, name };

    return pick(
        designs.map(design => (design.id === current.id ? renamed : design)),
        renamed
    );
}

/** Borra el diseño elegido y pasa al anterior; el último no se borra. */
export function removeDesign(custom: CustomDesigns): CustomDesignsChange {
    const { designs, current } = getDesigns(custom);
    if (designs.length === 1) return {};

    const index = designs.findIndex(design => design.id === current.id);
    const rest = designs.filter(design => design.id !== current.id);

    return pick(rest, rest[Math.max(0, index - 1)]);
}

/** Guarda el código del diseño elegido. */
export function saveDesignCode(custom: CustomDesigns, sources: CustomCode): CustomDesignsChange {
    const { designs, current } = getDesigns({ ...custom, ...code(sources) });

    return custom.designs?.length ? pick(designs, current) : code(sources);
}
