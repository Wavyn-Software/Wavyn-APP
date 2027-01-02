<div align="center">

<a href="../../README.md"><img src="flags/en.svg" height="28" alt="English"></a> <a href="README.es.md"><img src="flags/es-active.svg" height="28" alt="Español"></a>

<img src="../../public/icon.png" alt="Logo de Wavyn - APP" width="112">

# Wavyn - APP

Overlays para OBS, alertas y un solo chat para tus directos de Twitch, Kick y YouTube.

[![version](https://img.shields.io/badge/version-1.23.0-blue?style=for-the-badge&logo=github)](https://bcknd.xtomanuel.dev/wavyn-app/download)
[![Licencia: GPL-3.0](https://img.shields.io/badge/licencia-GPL--3.0-green?style=for-the-badge)](../../LICENSE)

[![Descargar para Windows](https://img.shields.io/badge/Descargar_para_Windows-3978f6?style=for-the-badge&logo=data:image/svg%2bxml;base64,PHN2ZyB4bWxucz0naHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmcnIHZpZXdCb3g9JzAgMCAyNCAyNCcgZmlsbD0nI2ZmZic%2BPHBhdGggZD0nTTAgMGgxMXYxMUgwek0xMyAwaDExdjExSDEzek0wIDEzaDExdjExSDB6TTEzIDEzaDExdjExSDEzeicvPjwvc3ZnPg%3D%3D&logoColor=white)](https://bcknd.xtomanuel.dev/wavyn-app/download)
[![Cambios de cada versión](https://img.shields.io/badge/Cambios_de_cada_versi%C3%B3n-30363d?style=for-the-badge&logo=keepachangelog&logoColor=white)](https://github.com/Wavyn-Software/Wavyn-APP/releases)
[![Informar de un problema](https://img.shields.io/badge/Informar_de_un_problema-c93c37?style=for-the-badge&logo=github&logoColor=white)](https://github.com/Wavyn-Software/Wavyn-APP/issues)

</div>

## Qué hace

Wavyn - APP es una aplicación de escritorio para quien emite. Se queda en la bandeja de Windows y sirve los overlays en tu
propio equipo; en OBS se añaden como fuentes de navegador y sus paneles, como docks.

| Para el directo | Qué muestra |
| --- | --- |
| **Alertas** | Los avisos del directo, con imágenes, sonido y texto a voz. |
| **Chats** | Cuatro formatos: normal, vertical, en una línea y con aspecto de WhatsApp. |
| **Encuestas y predicciones** | Las de Twitch en curso, con los votos o lo apostado y el resultado. |
| **Pantallas** | Starting Soon, Be Right Back y Ending. |
| **Eventos y redes sociales** | Un evento destacado y tus redes, que van rotando. |

| Para ti | Qué puedes hacer |
| --- | --- |
| **Multi Chat** | Leer y moderar los chats de las tres plataformas desde un solo sitio. |
| **Feed de actividad** | Ver todos los eventos, con filtros y búsqueda. |
| **Moderación** | Consultar quién ha hecho qué: sanciones, mensajes borrados, AutoMod y modos del chat. |

Cada overlay se configura desde la aplicación y los cambios se ven al momento en OBS. Si necesitas más, algunos admiten
código propio, con un editor incluido y tantos diseños guardados como quieras.

> Lo que se puede hacer en cada plataforma depende de su API. Por ejemplo, las encuestas y las predicciones son solo de Twitch.

## Empezar

1. [Descarga el instalador](https://bcknd.xtomanuel.dev/wavyn-app/download) y ábrelo.
2. En el **Dashboard**, conecta tus cuentas. Las alertas y el chat llegan a través de StreamElements.
3. En OBS, añade una fuente de **navegador** con la dirección del overlay:

    | Overlay | Dirección |
    | --- | --- |
    | Alertas | `http://localhost:5180/alerts` |
    | Chat | `http://localhost:5180/chat` |
    | Chat vertical | `http://localhost:5180/vertical-chat` |
    | Chat en una línea | `http://localhost:5180/lineal-chat` |
    | Chat de WhatsApp | `http://localhost:5180/wa-chat` |
    | Encuestas | `http://localhost:5180/polls` |
    | Predicciones | `http://localhost:5180/predictions` |
    | Temporizadores | `http://localhost:5180/timers` |
    | Texto a voz | `http://localhost:5180/tts` |
    | Redes sociales | `http://localhost:5180/social-media` |
    | Evento | `http://localhost:5180/event` |
    | Pantallas | `http://localhost:5180/starting-soon`, `/be-right-back` y `/ending` |

4. Para tener un panel dentro de OBS, añade un **dock de navegador** con `http://localhost:5180/panel/` y el nombre de la
   sección; por ejemplo, `http://localhost:5180/panel/multi-chat`.

En los ajustes puedes elegir qué programas se abren con Wavyn (OBS, Streamer.bot, Discord...) y cómo: en una ventana,
maximizados, minimizados o en la barra de notificaciones, si el programa lo permite. Los que ya estén abiertos no se tocan.
También puedes elegir cuáles se abren al abrir otro programa: con OBS, por ejemplo, Streamer.bot y Discord.

La aplicación tiene que estar abierta para que funcionen los overlays. Avisa cuando hay una versión nueva y se actualiza
desde la página **Actualización**, sin perder los datos.

## Stream Deck y otros programas

Pausa las alertas, controla los temporizadores o muestra un overlay con un botón que también enseña cómo está cada cosa:

| Programa | Plugin |
| --- | --- |
| [Elgato Stream Deck](https://www.elgato.com/downloads) y [MiraBox Stream Dock](https://mirabox.net/pages/download) | [Wavyn-Stream-Deck](https://github.com/Wavyn-Software/Wavyn-Stream-Deck) |
| [Macro Deck 3](https://macro-deck.app/) | [Wavyn-Macro-Deck](https://github.com/Wavyn-Software/Wavyn-Macro-Deck) |

También vale cualquier otro programa que haga peticiones HTTP: la página **Stream Deck y otros programas** de la aplicación tiene
la dirección de todo lo que se puede controlar.

## Tus datos

Los ajustes, el historial y las cuentas se guardan en tu equipo, en `%APPDATA%\Wavyn-APP`. Los registros están en
`%APPDATA%\Wavyn - APP\logs`.

La aplicación usa además el servidor de Wavyn, cuyo código no es público, para conectar las cuentas,
recibir los eventos de Kick, buscar actualizaciones y compartir el historial de moderación con los moderadores de tu canal.
Esto último se puede desactivar en los ajustes.

Si la aplicación falla, envía el error a [Sentry](https://sentry.io/), con su versión, la de Windows y los datos que lo
han causado (por ejemplo, el evento de StreamElements, con el nombre y el mensaje del espectador), para poder corregirlo.
Se puede desactivar al instalarla o en los ajustes.

## Política de firma de código

Los instaladores todavía no van firmados, así que Windows puede mostrar un aviso al abrirlos. Lo estamos preparando: firma de
código gratuita de [SignPath.io](https://about.signpath.io), con certificado de [SignPath Foundation](https://signpath.org).

- Solo se firma lo que [GitHub Actions](../../.github/workflows/installer.yml) compila con el código de este repositorio.
- Autores y revisores: [los miembros de Wavyn Software](https://github.com/orgs/Wavyn-Software/people).
- Quién aprueba las firmas: [los propietarios de Wavyn Software](https://github.com/orgs/Wavyn-Software/people?query=role%3Aowner).
  Aprueban cada versión a mano.
- Privacidad: lo que la aplicación guarda y envía está en [Tus datos](#tus-datos).

## Desarrollo

Necesitas Windows, [Node.js](https://nodejs.org/), [pnpm](https://pnpm.io/), [Rust](https://rustup.rs/) y las Visual Studio
Build Tools.

```bash
git clone -b dev https://github.com/Wavyn-Software/Wavyn-APP.git
cd Wavyn-APP
pnpm install
pnpm desktop:dev
```

`pnpm desktop:dev` abre la aplicación sin instalarla. La interfaz se recarga al cambiarla y la parte de Rust se vuelve a
compilar sola.

| Comando | Qué hace |
| --- | --- |
| `pnpm typecheck` | Comprueba los tipos de la interfaz. |
| `pnpm build` | Compila la interfaz en `build/client`. |
| `pnpm server-data` | Pasa al servidor los ajustes por defecto y las voces. Hay que ejecutarlo al cambiarlos en `shared/`. |
| `cargo test` (en `desktop/`) | Ejecuta los tests de la aplicación de escritorio. |
| `pnpm desktop:package` | Crea el instalador en `release/`. Necesita NSIS: `winget install NSIS.NSIS`. |

### Cómo está hecha

| Carpeta | Contenido |
| --- | --- |
| `src/` | La interfaz: una SPA de React Router, con los overlays, los paneles y la configuración. |
| `desktop/` | La aplicación, en Rust: la ventana, la bandeja y las actualizaciones. |
| `desktop/src/server/` | El servidor, dentro del mismo exe: las conexiones con las plataformas, la base de datos SQLite, la API (`/api`, puerto 5180) y el WebSocket de los overlays (puerto 5181). |
| `desktop/src/server/programs/` | Los programas que se abren con Wavyn o con otro programa. Para añadir uno, `catalog.rs`. |
| `shared/` | Los modelos y los ajustes por defecto de los overlays. |
| `installer/` | El instalador de NSIS. |

Los componentes comunes con las demás aplicaciones están en [Wavyn - Core](https://github.com/Wavyn-Software/Wavyn-Core).

## Colaborar

Los errores y las ideas, en [issues](https://github.com/Wavyn-Software/Wavyn-APP/issues). Para un cambio de código, abre un
pull request hacia `dev` después de pasar `pnpm typecheck` y `pnpm build`; si tocas `desktop/`, también `cargo fmt`,
`cargo clippy` y `cargo test`.

<details>
<summary>Publicar una versión (mantenedores)</summary>

Cada push a `dev` sube la versión con GitHub Actions según los mensajes de los commits, y crea la etiqueta y la release. Con
`[skip ci]` en el mensaje no lo hace.

El changelog sale en todos los idiomas: en español, el asunto del commit; en inglés, una línea al final del mensaje:

```text
feat(chat): emotes de 7TV en el Multi Chat

Changelog-en: feat(chat): 7TV emotes in the Multi Chat
```

`pnpm desktop:dist` integra `dev` en `main`, crea el instalador, lo sube y avisa a las aplicaciones abiertas. Usa estas
variables de `.env`: `WAVYN_APP_GITHUB_TOKEN`, `WAVYN_APP_SFTP_*`, `REDIS_WS_URL` y `REDIS_TOKEN`.

</details>

## Uso de IA

Wavyn empezó escrito a mano y ahora sigue con ayuda de la IA:

| Sin IA | Con IA |
| --- | --- |
| La idea y las primeras herramientas para OBS. | Refactorizar, optimizar y corregir el código. |
| El código inicial de Wavyn - APP. | Programar funciones nuevas y sus tests. |
| Decidir qué se hace y cómo tiene que funcionar. | Las traducciones de los textos. |
| Probarlo en la aplicación y pedir los cambios. | La documentación, los README, la web y el historial de cambios. |
| Dar el visto bueno a cada versión. | El logo de Wavyn Software y las imágenes para redes sociales. |

La IA se equivoca, también al traducir. Si ves un error o un texto raro, [avisa](https://github.com/Wavyn-Software/Wavyn-APP/issues).

## Licencia

[GPL-3.0](../../LICENSE). El nombre y el logo de Wavyn, y las imágenes y marcas de otras plataformas (los bits de Twitch y las
insignias de Kick, por ejemplo), no están incluidos: son de sus dueños.
