// src/components/Controls/TimerUrls.tsx

import { useState } from "react";

import { t } from "@wavyn/core/i18n";
import Select from "@wavyn/core/components/ui/Select";

import ControlUrls from "@/components/Controls/ControlUrls";
import type { Control } from "@/lib/controls";

/** Los temporizadores de un tipo: se elige uno y salen sus direcciones. */
export default function TimerUrls({ timers }: Readonly<{ timers: Control[] }>) {
    const [id, setId] = useState<string | null>(null);

    // El elegido se puede haber borrado o haber cambiado de dirección
    const timer = timers.find(timer => timer.id === id) ?? timers[0];

    if (!timer) return null;

    return (
        <>
            <Select
                label={t("app.controlsPage.timer")}
                value={timer.id}
                options={timers.map(({ id, name }) => ({ value: id, label: name }))}
                searchable={timers.length > 8}
                onChange={setId}
            />

            <ControlUrls
                key={timer.id}
                control={timer}
            />
        </>
    );
}
