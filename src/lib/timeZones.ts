// src/lib/timeZones.ts

import { Globe, Monitor } from "lucide-react";

import type { SelectOption } from "@wavyn/core/components/ui/Select";
import { t } from "@wavyn/core/i18n";

/** «America/Argentina/Buenos_Aires» → «America / Argentina / Buenos Aires». */
const nameOf = (zone: string) => zone.replaceAll("_", " ").replaceAll("/", " / ");

/** Lo que se diferencia ahora de la hora universal: «GMT+1». */
function offsetOf(timeZone: string) {
    try {
        const parts = new Intl.DateTimeFormat("en-US", { timeZone, timeZoneName: "shortOffset" }).formatToParts(new Date());

        return parts.find(part => part.type === "timeZoneName")?.value;
    } catch {
        // Una zona que no existe
        return undefined;
    }
}

const option = (zone: string): SelectOption => ({ value: zone, label: nameOf(zone), tag: offsetOf(zone), icon: Globe });

/** Las zonas horarias para elegir una: primero la de este PC (vacía), y también la elegida si no está en la lista. */
export function getTimeZoneOptions(selected: string): SelectOption[] {
    const own = Intl.DateTimeFormat().resolvedOptions().timeZone;
    const zones = ["UTC", ...Intl.supportedValuesOf("timeZone").filter(zone => zone !== "UTC")];

    if (selected && !zones.includes(selected)) zones.unshift(selected);

    return [
        { value: "", label: t("app.timers.timeZoneOfThisPc", { zone: nameOf(own) }), tag: offsetOf(own), icon: Monitor },
        ...zones.map(option)
    ];
}
