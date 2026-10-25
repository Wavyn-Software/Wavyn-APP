// server/http/createSettingsRoute.ts

import { NextResponse } from "next/server";

import SettingsRepository from "@/server/repositories/SettingsRepository";
import type { SettingsKey } from "@/shared/settings/SettingsKey";

type PlainObject = Record<string, unknown>;

function isPlainObject(value: unknown): value is PlainObject {
    return typeof value === "object" && value !== null && !Array.isArray(value);
}

function coerce(base: unknown, value: unknown): unknown {
    switch (typeof base) {
        case "number": {
            const number = Number(value);

            return Number.isFinite(number) ? number : base;
        }

        case "string":
            return String(value);

        case "boolean":
            return Boolean(value);

        default:
            if (isPlainObject(base)) {
                return mergeSettings(base, value);
            }

            if (Array.isArray(base)) {
                return Array.isArray(value) ? value : base;
            }

            return value;
    }
}

/**
 * Mezcla en profundidad `source` sobre `target`.
 *
 * Los valores de `target` definen el tipo esperado: los primitivos
 * se convierten a ese tipo, los objetos se mezclan recursivamente
 * y los arreglos se reemplazan. Las claves desconocidas se conservan.
 */
export function mergeSettings<T>(target: T, source: unknown): T {
    if (!isPlainObject(target) || !isPlainObject(source)) {
        return target;
    }

    const result: PlainObject = { ...target };

    for (const [key, value] of Object.entries(source)) {
        if (value === undefined) {
            continue;
        }

        result[key] = key in target ? coerce(target[key], value) : value;
    }

    return result as T;
}

interface SettingsRouteOptions<T> {
    /**
     * Permite migrar valores antiguos después de leerlos.
     */
    normalize?: (settings: T, stored: Partial<T>) => T;
}

/**
 * Crea los handlers GET/PUT de una ruta que guarda un objeto de
 * configuración como JSON bajo una clave de `settings`.
 */
export default function createSettingsRoute<T extends object>(
    key: SettingsKey,
    defaults: T,
    { normalize }: SettingsRouteOptions<T> = {}
) {
    function read(): T {
        const value = SettingsRepository.get(key);

        if (!value) {
            return defaults;
        }

        try {
            const stored = JSON.parse(value) as Partial<T>;
            const settings = mergeSettings(defaults, stored);

            return normalize ? normalize(settings, stored) : settings;
        } catch {
            return defaults;
        }
    }

    async function GET() {
        return NextResponse.json(read());
    }

    async function PUT(request: Request) {
        const body = (await request.json()) as Partial<T>;

        const settings = mergeSettings(read(), body);

        SettingsRepository.set(key, JSON.stringify(settings));

        return NextResponse.json({ ok: true, settings });
    }

    return { read, GET, PUT };
}
