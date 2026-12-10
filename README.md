<div align="center">

[![version](https://img.shields.io/badge/version-1.7.11-blue?style=for-the-badge&logo=github)](https://bcknd.xtomanuel.dev/wavyn-app/download)

</div>

# Wavyn - APP

Gestión de overlays para streamings con OBS Studio: alertas, chats y paneles de Twitch, Kick y YouTube.

## Arquitectura

- **Aplicación de escritorio** (`desktop/`, en Rust): un exe que sirve la interfaz en `http://localhost:5180` (la SPA de
  React Router 8 de `src/`, compilada con `pnpm build` en `build/client`) y los archivos de `public/`, pasa `/api` al
  servidor, lo arranca y lo cierra, vive en la bandeja, muestra las notificaciones y comprueba las actualizaciones.
  Sus logs están en `%APPDATA%\Wavyn - APP\logs` (el del servidor en `server.log`).
- **Servidor** (`server/`, en Node): las conexiones con Twitch, Kick, YouTube y StreamElements, la base de datos
  (`%APPDATA%\Wavyn-APP`), el WebSocket de los overlays (`5181`), el canal de comandos con la aplicación de escritorio
  (`5182`) y la API (`127.0.0.1:5183`, las rutas de `server/http/api`). En la app instalada corre con su propio
  `node.exe` (`runtime\`).

## Desarrollo

| Comando | Qué hace |
| --- | --- |
| `pnpm dev` | El servidor y la interfaz con Vite en `127.0.0.1:5184` (recarga en caliente), sin la aplicación de escritorio. |
| `cargo run -- --dev` (en `desktop/`) | La aplicación de escritorio con su servidor (`tsx watch`) y la interfaz de `build/client` (`pnpm build` antes). |
| `pnpm dev:web` + `cargo run -- --dev --vite` | La aplicación de escritorio con la interfaz desde Vite (recarga en caliente). |
| `cargo test` (en `desktop/`) | Los tests de la aplicación de escritorio. |
| `pnpm typecheck` | Comprueba los tipos. |

La aplicación de escritorio necesita Rust (`winget install Rustlang.Rustup`) y las Visual Studio Build Tools.

## Versiones

- `pnpm desktop:package`: el instalador, `release/Wavyn - APP Setup X.Y.Z.exe` (`installer/wavyn.nsi`, necesita NSIS:
  `winget install NSIS.NSIS`; también sirve el que dejó electron-builder en su caché).
- `pnpm desktop:dist`: lo empaqueta y lo publica (bcknd y el aviso en Redis).

La aplicación se actualiza sola: la página `/update` descarga el instalador (el servidor) y la aplicación de escritorio
lo ejecuta en silencio, se cierra y vuelve a abrirse al terminar. El instalador se instala sobre la versión de Electron
(misma carpeta, mismas claves del registro) y conserva los datos.
