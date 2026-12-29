// src/components/Settings/LinkedPrograms.tsx

import { X } from "lucide-react";
import { useState } from "react";

import { t } from "@wavyn/core/i18n";
import Select from "@wavyn/core/components/ui/Select";
import { SkeletonList } from "@wavyn/core/components/ui/Skeleton";
import type usePrograms from "@/hooks/usePrograms";
import { modeOptions, type Program } from "@/hooks/usePrograms";

type Props = Pick<ReturnType<typeof usePrograms>, "programs" | "link">;

function PickProgram({
    label,
    programs,
    onPick
}: Readonly<{ label: string; programs: Program[]; onPick: (id: string) => void }>) {
    return (
        <Select
            label={label}
            size="sm"
            value=""
            options={[{ value: "", label }, ...programs.map(({ id, name }) => ({ value: id, label: name }))]}
            onChange={id => id && onPick(id)}
        />
    );
}

/** Los programas que se abren cuando se abre otro (con OBS, por ejemplo, Streamer.bot), mientras Wavyn está abierto. */
export default function LinkedPrograms({ programs, link }: Readonly<Props>) {
    /** Los elegidos a los que aún no se les ha añadido ninguno: no se guardan. */
    const [added, setAdded] = useState<string[]>([]);

    if (!programs) {
        return (
            <SkeletonList
                count={1}
                height={60}
            />
        );
    }

    const shown = programs.filter(({ id, opens }) => opens.length > 0 || added.includes(id));
    const others = programs.filter(program => !shown.includes(program));

    return (
        <>
            {shown.map(program => {
                const opens = program.opens.flatMap(({ id, mode }) => {
                    const other = programs.find(candidate => candidate.id === id);

                    return other ? [{ other, mode }] : [];
                });
                const available = programs.filter(
                    ({ id }) => id !== program.id && !program.opens.some(opened => opened.id === id)
                );

                return (
                    <div
                        key={program.id}
                        className="settings-linked"
                    >
                        <div className="settings-option">
                            <img
                                className="settings-programs-icon"
                                src={`/api/programs/${program.id}/icon`}
                                alt=""
                            />

                            <div className="settings-option-content">
                                <strong>{t("app.programs.whenOpens", { name: program.name })}</strong>
                            </div>

                            {available.length > 0 && (
                                <PickProgram
                                    label={t("app.programs.add")}
                                    programs={available}
                                    onPick={id => void link(program, id, "window")}
                                />
                            )}
                        </div>

                        {opens.map(({ other, mode }) => (
                            <div
                                key={other.id}
                                className="settings-option settings-linked-program"
                            >
                                <img
                                    className="settings-programs-icon"
                                    src={`/api/programs/${other.id}/icon`}
                                    alt=""
                                />

                                <div className="settings-option-content">
                                    <strong>{other.name}</strong>
                                </div>

                                <Select
                                    label={t("app.programs.modeOf", { name: other.name })}
                                    size="sm"
                                    value={mode}
                                    options={modeOptions(other)}
                                    onChange={value => void link(program, other.id, value)}
                                />

                                <button
                                    type="button"
                                    className="panel-button"
                                    title={t("app.programs.unlink", { name: other.name })}
                                    aria-label={t("app.programs.unlink", { name: other.name })}
                                    onClick={() => {
                                        // Aunque sea el último, sigue a la vista para añadir otro
                                        setAdded(current => [...current, program.id]);
                                        void link(program, other.id, null);
                                    }}
                                >
                                    <X size={14} />
                                </button>
                            </div>
                        ))}
                    </div>
                );
            })}

            <div className="settings-option">
                <div className="settings-option-content">
                    <small>{t("app.programs.linkedDescription")}</small>
                </div>

                {programs.length > 1 && others.length > 0 && (
                    <PickProgram
                        label={t("app.programs.choose")}
                        programs={others}
                        onPick={id => setAdded(current => [...current, id])}
                    />
                )}
            </div>
        </>
    );
}
