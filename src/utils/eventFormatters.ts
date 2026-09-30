// src/utils/eventFormatters.ts

const WEEKDAYS = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];

const MONTHS = [
    "enero",
    "febrero",
    "marzo",
    "abril",
    "mayo",
    "junio",
    "julio",
    "agosto",
    "septiembre",
    "octubre",
    "noviembre",
    "diciembre"
];

function capitalize(value: string) {
    if (!value) {
        return value;
    }

    return value.charAt(0).toUpperCase() + value.slice(1);
}

export function formatEventDate(value: string, format: string) {
    if (!value) {
        return "";
    }

    const [year, month, day] = value.split("-").map(Number);

    if (!year || !month || !day) {
        return "";
    }

    const date = new Date(year, month - 1, day);

    const weekday = WEEKDAYS[date.getDay()];
    const monthName = MONTHS[month - 1];

    const variables: Record<string, string> = {
        ds: weekday,
        Ds: capitalize(weekday),
        DS: weekday.toUpperCase(),

        d: String(day),
        dd: String(day).padStart(2, "0"),

        m: String(month),
        mm: String(month).padStart(2, "0"),

        mmm: monthName,
        Mmm: capitalize(monthName),
        MMM: monthName.toUpperCase(),

        aa: String(year).slice(-2),
        aaaa: String(year)
    };

    return format.replace(/\{(ds|Ds|DS|d|dd|m|mm|mmm|Mmm|MMM|aa|aaaa)\}/g, (_, key: string) => variables[key] ?? "");
}

export function formatEventCountdown(countdown: {
    days: number;
    hours: number;
    minutes: number;
    seconds: number;
    finished: boolean;
}) {
    if (countdown.finished) {
        return "";
    }

    const hours = String(countdown.hours).padStart(2, "0");
    const minutes = String(countdown.minutes).padStart(2, "0");
    const seconds = String(countdown.seconds).padStart(2, "0");

    if (countdown.days > 0) {
        return `${countdown.days} DÍAS ${hours}:${minutes}:${seconds}`;
    }

    return `${hours}:${minutes}:${seconds}`;
}
