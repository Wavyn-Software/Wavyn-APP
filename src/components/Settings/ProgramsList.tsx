// src/components/Settings/ProgramsList.tsx

import { RefreshCw } from "lucide-react";
import { useCallback, useEffect, useState } from "react";

import { t } from "@wavyn/core/i18n";
import { Switch } from "@wavyn/core/components/Panel/Fields";
import Select from "@wavyn/core/components/ui/Select";
import { SkeletonList } from "@wavyn/core/components/ui/Skeleton";
import { apiRequest } from "@wavyn/core/lib/api";
import { useToast } from "@wavyn/core/toast/ToastContext";

type Mode = "window" | "maximized" | "minimized" | "tray";

/** Un programa de streaming que está en este equipo (desktop/src/server/programs). */
interface Program {
    id: string;
    name: string;
    /** Si se abre con Wavyn. */
    enabled: boolean;
    mode: Mode;
    /** Los que admite: no todos pueden abrirse en la barra de notificaciones, y algunos tienen un tamaño fijo. */
    modes: Mode[];
    running: boolean;
}

const MODES: Record<Mode, () => string> = {
    window: () => t("app.programs.window"),
    maximized: () => t("app.programs.maximized"),
    minimized: () => t("app.programs.minimized"),
    tray: () => t("app.programs.tray")
};

/** Los programas que se abren al iniciar Wavyn, y cómo se abre la ventana de cada uno. */
export default function ProgramsList() {
    const { error } = useToast();

    const [programs, setPrograms] = useState<Program[] | null>(null);
    const [searching, setSearching] = useState(true);

    const search = useCallback(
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
        void search();
    }, [search]);

    /** Se ve al momento; si no se puede guardar, vuelve a como estaba. */
    async function change(program: Program, changes: Partial<Pick<Program, "enabled" | "mode">>) {
        const next = { ...program, ...changes };
        const put = (value: Program) =>
            setPrograms(current => current?.map(other => (other.id === value.id ? value : other)) ?? null);

        put(next);

        try {
            await apiRequest(`/api/programs/${program.id}`, {
                method: "PUT",
                body: { enabled: next.enabled, mode: next.mode }
            });
        } catch (exception) {
            put(program);
            error({
                title: t("app.programs.saveFailed"),
                message: exception instanceof Error ? exception.message : undefined
            });
        }
    }

    if (!programs) {
        return (
            <SkeletonList
                count={3}
                height={60}
            />
        );
    }

    return (
        <>
            {programs.length === 0 && <p className="settings-programs-empty">{t("app.programs.none")}</p>}

            {programs.map(program => (
                <div
                    key={program.id}
                    className="settings-option"
                >
                    <img
                        className="settings-programs-icon"
                        src={`/api/programs/${program.id}/icon`}
                        alt=""
                    />

                    <div className="settings-option-content">
                        <strong>{program.name}</strong>

                        {program.running && <small>{t("app.programs.running")}</small>}
                    </div>

                    {program.enabled && (
                        <Select
                            label={t("app.programs.modeOf", { name: program.name })}
                            size="sm"
                            value={program.mode}
                            options={program.modes.map(value => ({ value, label: MODES[value]() }))}
                            onChange={mode => void change(program, { mode })}
                        />
                    )}

                    <span
                        className="settings-programs-switch"
                        title={t("app.programs.openWith", { name: program.name })}
                    >
                        <Switch
                            checked={program.enabled}
                            onChange={enabled => void change(program, { enabled })}
                        />
                    </span>
                </div>
            ))}

            <div className="settings-option">
                <div className="settings-option-content">
                    <small>{t("app.programs.description")}</small>
                </div>

                <button
                    type="button"
                    className="panel-button"
                    disabled={searching}
                    onClick={() => {
                        setSearching(true);
                        void search();
                    }}
                >
                    <RefreshCw size={14} />

                    {t("app.programs.refresh")}
                </button>
            </div>
        </>
    );
}
