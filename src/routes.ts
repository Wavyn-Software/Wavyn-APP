// src/routes.ts

import { index, layout, type RouteConfig, route } from "@react-router/dev/routes";

/** Las secciones con overlay, panel y página de configuración (src/routes/(overlay), (panel) y (config)). */
const OVERLAYS = [
    "alerts",
    "be-right-back",
    "chat",
    "ending",
    "event",
    "lineal-chat",
    "polls",
    "predictions",
    "social-media",
    "starting-soon",
    "timers",
    "tts",
    "vertical-chat",
    "wa-chat"
];
const SECTIONS = [...OVERLAYS, "activity-feed", "moderation", "multi-chat"].sort();

const page = (path: string, file: string, id?: string) => route(path, `./routes/${file}`, { caseSensitive: true, id });

/**
 * La aplicación es una SPA (react-router.config.ts): la aplicación de escritorio (desktop/, en Rust) sirve sus archivos y
 * pasa /api al servidor (server/http/ApiServer.ts).
 */
export default [
    index("./routes/page.tsx"),
    page("/dashboard", "dashboard/page.tsx"),
    page("/settings", "settings/page.tsx"),
    page("/update", "update/page.tsx"),
    page("/changelog", "changelog/page.tsx"),
    page("/controls", "controls/page.tsx"),

    // Los overlays de OBS
    layout(
        "./routes/(overlay)/layout.tsx",
        OVERLAYS.map(name => page(`/${name}`, `(overlay)/${name}/page.tsx`))
    ),

    // Los paneles (docks de OBS)
    layout(
        "./routes/(panel)/layout.tsx",
        SECTIONS.map(name => page(`/panel/${name}`, `(panel)/panel/${name}/page.tsx`))
    ),

    // Las páginas de configuración: el panel de cada sección dentro de la aplicación, y el código personalizado
    layout("./routes/(config)/layout.tsx", [
        ...SECTIONS.map(name => page(`/config/${name}`, `(config)/config/${name}/page.tsx`)),
        page("/custom/:type", "(config)/custom/[type]/page.tsx")
    ]),

    // Cualquier otra ruta: error 404
    route("*", "./routes/not-found.tsx")
] satisfies RouteConfig;
