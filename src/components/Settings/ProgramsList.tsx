// src/components/Settings/ProgramsList.tsx

import { Plus, RefreshCw, X } from "lucide-react";
import { useState } from "react";

import { t } from "@wavyn/core/i18n";
import { Switch } from "@wavyn/core/components/Panel/Fields";
import ConfirmButton from "@wavyn/core/components/ui/ConfirmButton";
import Select from "@wavyn/core/components/ui/Select";
import { SkeletonList } from "@wavyn/core/components/ui/Skeleton";
import useSavedState from "@wavyn/core/hooks/useSavedState";
import ProgramIcon from "@/components/Settings/ProgramIcon";
import usePrograms, { modeOptions, type Program, type ProgramMode } from "@/hooks/usePrograms";

/** La propia aplicación, que también es una app principal: su pestaña no se quita. */
const WAVYN = "wavyn";

interface MainApp {
    id: string;
    name: string;
    /** Null: Wavyn. */
    program: Program | null;
    /** Cuántos se abren con ella. */
    count: number;
}

const isText = (value: unknown): value is string => typeof value === "string";

const isTexts = (value: unknown): value is string[] => Array.isArray(value) && value.every(isText);

/**
 * Una pestaña por cada app principal, Wavyn y las que se añadan, con los programas que se abren al abrirla y cómo se abre
 * la ventana de cada uno.
 */
export default function ProgramsList() {
    const { programs, searching, search, change, link, unlink } = usePrograms();
    const [selected, setSelected] = useSavedState<string>("wavyn.programs.main", WAVYN, isText);
    /** Las pestañas añadidas, en su orden: también las que aún no abren ningún programa. */
    const [added, setAdded] = useSavedState<string[]>("wavyn.programs.tabs", ["obs"], isTexts);
    const [adding, setAdding] = useState(false);

    if (!programs) {
        return (
            <SkeletonList
                count={3}
                height={60}
            />
        );
    }

    const appOf = (program: Program): MainApp => ({
        id: program.id,
        name: program.name,
        program,
        count: program.opens.filter(({ id }) => programs.some(other => other.id === id)).length
    });
    const tabs: MainApp[] = [
        { id: WAVYN, name: "Wavyn", program: null, count: programs.filter(({ enabled }) => enabled).length },
        ...added.flatMap(id => programs.filter(program => program.id === id)).map(appOf),
        // Las que ya abren otros programas, aunque no se hayan añadido aquí
        ...programs.filter(({ id, opens }) => opens.length > 0 && !added.includes(id)).map(appOf)
    ];
    const main = tabs.find(({ id }) => id === selected) ?? tabs[0];
    const available = programs.filter(({ id }) => tabs.every(tab => tab.id !== id));
    const choosing = adding && available.length > 0;

    /** Cómo se abre con la app principal; null si no se abre. */
    const modeOf = (program: Program): ProgramMode | null =>
        main.program
            ? (main.program.opens.find(({ id }) => id === program.id)?.mode ?? null)
            : program.enabled
              ? program.mode
              : null;

    /** Su pestaña sigue ahí aunque se le quiten todos los programas. */
    const keep = (id: string) => setAdded(current => (current.includes(id) ? current : [...current, id]));

    function setMode(program: Program, mode: ProgramMode | null) {
        if (main.program) {
            keep(main.id);
            void link(main.program, program.id, mode);
        } else {
            void change(program, mode ? { enabled: true, mode } : { enabled: false });
        }
    }

    function show(id: string) {
        setSelected(id);
        setAdding(false);
    }

    function add(id: string) {
        keep(id);
        show(id);
    }

    function remove(program: Program) {
        setAdded(current => current.filter(id => id !== program.id));
        show(WAVYN);
        void unlink(program);
    }

    return (
        <>
            {programs.length > 0 && (
                <div
                    className="settings-programs-tabs"
                    role="group"
                    aria-label={t("app.programs.tabs")}
                >
                    {tabs.map(app => (
                        <button
                            key={app.id}
                            type="button"
                            aria-pressed={!choosing && app.id === main.id}
                            onClick={() => show(app.id)}
                        >
                            <MainIcon app={app} />
                            {app.name}
                            {app.count > 0 && <em>{app.count}</em>}
                        </button>
                    ))}

                    {available.length > 0 && (
                        <button
                            type="button"
                            className="settings-programs-add"
                            aria-pressed={choosing}
                            onClick={() => setAdding(!choosing)}
                        >
                            <Plus size={14} />
                            {t("app.programs.add")}
                        </button>
                    )}
                </div>
            )}

            {programs.length === 0 && <p className="settings-programs-empty">{t("app.programs.none")}</p>}

            {choosing && (
                <div className="settings-programs-choose">
                    <p>{t("app.programs.addHint")}</p>

                    {available.map(({ id, name }) => (
                        <button
                            key={id}
                            type="button"
                            onClick={() => add(id)}
                        >
                            <ProgramIcon id={id} />
                            {name}
                        </button>
                    ))}
                </div>
            )}

            {programs.length > 0 && !choosing && (
                <>
                    <div className="settings-programs-main">
                        <MainIcon app={main} />

                        <div className="settings-option-content">
                            <strong>{t("app.programs.whenOpens", { name: main.name })}</strong>
                            <small>{t("app.programs.mainHint")}</small>
                        </div>

                        {main.program && (
                            <RemoveTab
                                key={main.id}
                                app={main}
                                onRemove={remove}
                            />
                        )}
                    </div>

                    {programs
                        .filter(({ id }) => id !== main.id)
                        .map(program => {
                            const mode = modeOf(program);

                            return (
                                <div
                                    key={program.id}
                                    className="settings-option"
                                >
                                    <ProgramIcon id={program.id} />

                                    <div className="settings-option-content">
                                        <strong>{program.name}</strong>

                                        {program.running && <small>{t("app.programs.running")}</small>}
                                    </div>

                                    {mode && (
                                        <Select
                                            label={t("app.programs.modeOf", { name: program.name })}
                                            size="sm"
                                            value={mode}
                                            options={modeOptions(program)}
                                            onChange={value => setMode(program, value)}
                                        />
                                    )}

                                    <span
                                        className="settings-programs-switch"
                                        title={t("app.programs.openWith", { name: program.name, main: main.name })}
                                    >
                                        <Switch
                                            checked={mode !== null}
                                            onChange={enabled => setMode(program, enabled ? program.mode : null)}
                                        />
                                    </span>
                                </div>
                            );
                        })}
                </>
            )}

            <div className="settings-option">
                <div className="settings-option-content">
                    <small>
                        {main.program && `${t("app.programs.whileOpen")} `}
                        {t("app.programs.description")}
                    </small>
                </div>

                <button
                    type="button"
                    className="panel-button"
                    disabled={searching}
                    onClick={search}
                >
                    <RefreshCw size={14} />

                    {t("app.programs.refresh")}
                </button>
            </div>
        </>
    );
}

/** Quita la pestaña de una app; si abre algún programa, pregunta antes. */
function RemoveTab({ app, onRemove }: Readonly<{ app: MainApp; onRemove: (program: Program) => void }>) {
    const { program, name } = app;
    if (!program) return null;

    if (program.opens.length > 0) {
        return (
            <ConfirmButton
                className="settings-programs-remove"
                title={t("app.programs.remove")}
                message={t("app.programs.removeConfirm", { name })}
                confirmText={t("app.programs.removeShort")}
                onConfirm={() => onRemove(program)}
            >
                <X size={15} />
            </ConfirmButton>
        );
    }

    return (
        <button
            type="button"
            className="settings-programs-remove"
            title={t("app.programs.remove")}
            aria-label={t("app.programs.remove")}
            onClick={() => onRemove(program)}
        >
            <X size={15} />
        </button>
    );
}

function MainIcon({ app }: Readonly<{ app: MainApp }>) {
    if (app.program) {
        return (
            <ProgramIcon
                key={app.id}
                id={app.id}
            />
        );
    }

    return (
        <img
            className="settings-programs-icon"
            src="/Wavyn-APP.png"
            alt=""
        />
    );
}
