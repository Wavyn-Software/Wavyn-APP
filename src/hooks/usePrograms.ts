// src/hooks/usePrograms.ts

import { AppWindow, type LucideIcon, Maximize2, Minus, PanelBottom } from "lucide-react";
import { useCallback, useEffect, useState } from "react";

import { t } from "@wavyn/core/i18n";
import { apiRequest } from "@wavyn/core/lib/api";
import { useToast } from "@wavyn/core/toast/ToastContext";

export type ProgramMode = "window" | "maximized" | "minimized" | "tray";

/** Un programa de streaming que está en este equipo (desktop/src/server/programs). */
export interface Program {
    id: string;
    name: string;
    /** Si se abre con Wavyn. */
    enabled: boolean;
    mode: ProgramMode;
    /** Los que admite: no todos pueden abrirse en la barra de notificaciones, y algunos tienen un tamaño fijo. */
    modes: ProgramMode[];
    running: boolean;
    /** Los que se abren cuando se abre este. */
    opens: { id: string; mode: ProgramMode }[];
}

const MODES: Record<ProgramMode, () => string> = {
    window: () => t("app.programs.window"),
    maximized: () => t("app.programs.maximized"),
    minimized: () => t("app.programs.minimized"),
    tray: () => t("app.programs.tray")
};

const MODE_ICONS: Record<ProgramMode, LucideIcon> = {
    window: AppWindow,
    maximized: Maximize2,
    minimized: Minus,
    tray: PanelBottom
};

export const modeOptions = ({ modes }: Program) =>
    modes.map(value => ({ value, label: MODES[value](), icon: MODE_ICONS[value] }));

/** Los programas de este equipo, y cuáles se abren con Wavyn o con otro programa. */
export default function usePrograms() {
    const { error } = useToast();

    /** Null hasta la primera respuesta. */
    const [programs, setPrograms] = useState<Program[] | null>(null);
    const [searching, setSearching] = useState(true);

    const load = useCallback(
        () =>
            apiRequest<Program[]>("/api/programs")
                .then(setPrograms)
                .catch((exception: unknown) => {
                    setPrograms(current => current ?? []);
                    error({
                        title: t("app.programs.loadFailed"),
                        message: exception instanceof Error ? exception.message : undefined
                    });
                })
                .finally(() => setSearching(false)),
        [error]
    );

    useEffect(() => {
        void load();
    }, [load]);

    function search() {
        setSearching(true);
        void load();
    }

    /** Se ve al momento; si no se puede guardar, vuelve a como estaba. */
    async function save(program: Program, next: Program, request: () => Promise<unknown>) {
        const put = (value: Program) =>
            setPrograms(current => current?.map(other => (other.id === value.id ? value : other)) ?? null);

        put(next);

        try {
            await request();
        } catch (exception) {
            put(program);
            error({
                title: t("app.programs.saveFailed"),
                message: exception instanceof Error ? exception.message : undefined
            });
        }
    }

    /** Si se abre con Wavyn, y cómo. */
    function change(program: Program, changes: Partial<Pick<Program, "enabled" | "mode">>) {
        const next = { ...program, ...changes };

        return save(program, next, () =>
            apiRequest(`/api/programs/${program.id}`, { method: "PUT", body: { enabled: next.enabled, mode: next.mode } })
        );
    }

    /** Que `id` se abra al abrir `program`, y cómo; sin `mode`, que ya no se abra. */
    function link(program: Program, id: string, mode: ProgramMode | null) {
        const url = `/api/programs/${program.id}/opens/${id}`;
        const known = program.opens.some(other => other.id === id);
        const opens = !mode
            ? program.opens.filter(other => other.id !== id)
            : known
              ? program.opens.map(other => (other.id === id ? { id, mode } : other))
              : [...program.opens, { id, mode }];

        return save(program, { ...program, opens }, () =>
            mode ? apiRequest(url, { method: "PUT", body: { mode } }) : apiRequest(url, { method: "DELETE" })
        );
    }

    /** Que `program` ya no abra ninguno. */
    function unlink(program: Program) {
        return save(program, { ...program, opens: [] }, async () => {
            for (const { id } of program.opens) {
                await apiRequest(`/api/programs/${program.id}/opens/${id}`, { method: "DELETE" });
            }
        });
    }

    return { programs, searching, search, change, link, unlink };
}
