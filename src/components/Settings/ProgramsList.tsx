// src/components/Settings/ProgramsList.tsx

import { RefreshCw } from "lucide-react";

import { t } from "@wavyn/core/i18n";
import { Switch } from "@wavyn/core/components/Panel/Fields";
import Select from "@wavyn/core/components/ui/Select";
import { SkeletonList } from "@wavyn/core/components/ui/Skeleton";
import useSavedState from "@wavyn/core/hooks/useSavedState";
import ProgramIcon from "@/components/Settings/ProgramIcon";
import usePrograms, { modeOptions, type Program, type ProgramMode } from "@/hooks/usePrograms";

/** La propia aplicación, que también puede ser la principal. */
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

/** Una app principal, Wavyn u otra, y los programas que se abren al abrirla, con cómo se abre la ventana de cada uno. */
export default function ProgramsList() {
    const { programs, searching, search, change, link } = usePrograms();
    const [selected, setSelected] = useSavedState<string>("wavyn.programs.main", WAVYN, isText);

    if (!programs) {
        return (
            <SkeletonList
                count={3}
                height={60}
            />
        );
    }

    const apps: MainApp[] = [
        { id: WAVYN, name: "Wavyn", program: null, count: programs.filter(({ enabled }) => enabled).length },
        ...programs.map(program => ({
            id: program.id,
            name: program.name,
            program,
            count: program.opens.filter(({ id }) => programs.some(other => other.id === id)).length
        }))
    ];
    const main = apps.find(({ id }) => id === selected) ?? apps[0];
    const configured = apps.filter(({ count }) => count > 0);

    /** Cómo se abre con la app principal; null si no se abre. */
    const modeOf = (program: Program): ProgramMode | null =>
        main.program
            ? (main.program.opens.find(({ id }) => id === program.id)?.mode ?? null)
            : program.enabled
              ? program.mode
              : null;

    function setMode(program: Program, mode: ProgramMode | null) {
        if (main.program) void link(main.program, program.id, mode);
        else void change(program, mode ? { enabled: true, mode } : { enabled: false });
    }

    return (
        <>
            <div className="settings-programs-main">
                <MainIcon app={main} />

                <div className="settings-option-content">
                    <span className="settings-programs-label">{t("app.programs.main")}</span>
                    <strong>{main.name}</strong>
                    <small>{t("app.programs.mainHint")}</small>
                </div>

                <Select
                    label={t("app.programs.main")}
                    size="sm"
                    value={main.id}
                    options={apps.map(({ id, name }) => ({ value: id, label: name }))}
                    onChange={setSelected}
                />
            </div>

            {configured.some(({ id }) => id !== main.id) && (
                <div className="settings-programs-configured">
                    <span>{t("app.programs.configured")}</span>

                    {configured.map(app => (
                        <button
                            key={app.id}
                            type="button"
                            aria-pressed={app.id === main.id}
                            onClick={() => setSelected(app.id)}
                        >
                            <MainIcon app={app} />
                            {app.name}
                            <em>{app.count}</em>
                        </button>
                    ))}
                </div>
            )}

            {programs.length === 0 ? (
                <p className="settings-programs-empty">{t("app.programs.none")}</p>
            ) : (
                <p className="settings-programs-lead">{t("app.programs.whenOpens", { name: main.name })}</p>
            )}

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
