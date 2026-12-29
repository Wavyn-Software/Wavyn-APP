// src/components/Settings/ProgramsList.tsx

import { RefreshCw } from "lucide-react";

import { t } from "@wavyn/core/i18n";
import { Switch } from "@wavyn/core/components/Panel/Fields";
import Select from "@wavyn/core/components/ui/Select";
import { SkeletonList } from "@wavyn/core/components/ui/Skeleton";
import type usePrograms from "@/hooks/usePrograms";
import { modeOptions } from "@/hooks/usePrograms";

type Props = Pick<ReturnType<typeof usePrograms>, "programs" | "searching" | "search" | "change">;

/** Los programas que se abren al iniciar Wavyn, y cómo se abre la ventana de cada uno. */
export default function ProgramsList({ programs, searching, search, change }: Readonly<Props>) {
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
                            options={modeOptions(program)}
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
                    onClick={search}
                >
                    <RefreshCw size={14} />

                    {t("app.programs.refresh")}
                </button>
            </div>
        </>
    );
}
