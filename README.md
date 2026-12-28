<div align="center">

[![version](https://img.shields.io/badge/version-1.7.67-blue?style=for-the-badge&logo=github)](https://bcknd.xtomanuel.dev/wavyn-app/download)

</div>

# Wavyn - APP

Gestión de overlays para streamings con OBS Studio: alertas, chats y paneles de Twitch, Kick y YouTube.

## Arquitectura

-   **Aplicación de escritorio** (`desktop/`, en Rust): un exe que sirve la interfaz en `http://localhost:5180` (la SPA de
  React Router 8 de `src/`, compilada con `pnpm build` en `build/client`) y los archivos de `public/`, vive en la
  bandeja, muestra las notificaciones y comprueba las actualizaciones. Sus logs están en `%APPDATA%\Wavyn - APP\logs`.
-   **Servidor** (`desktop/src/server/`, dentro del mismo exe): las conexiones con Twitch, Kick, YouTube y
  StreamElements, la base de datos SQLite (`%APPDATA%\Wavyn-APP`), el WebSocket de los overlays (`5181`) y la API
  (`/api` en `5180`, `desktop/src/server/api.rs`). Los ajustes por defecto de los overlays y las voces del TTS salen de
  `shared/` con `pnpm server-data` (`desktop/src/server/generated`): hay que ejecutarlo al cambiarlos.

## Desarrollo

| Comando | Qué hace |
| --- | --- |
| `cargo run -- --dev` (en `desktop/`) | La aplicación de escritorio con la interfaz de `build/client` (`pnpm build` antes). |
| `pnpm dev` + `cargo run -- --dev --vite` | La aplicación de escritorio con la interfaz desde Vite (recarga en caliente). |
| `pnpm desktop:dev` | Lo mismo en un solo comando, sin instalarla: Vite y la aplicación de Rust, que se vuelve a compilar y abrir sola al cambiar `desktop/`. |
| `cargo test` (en `desktop/`) | Los tests de la aplicación de escritorio. |
| `pnpm typecheck` | Comprueba los tipos. |

La aplicación de escritorio necesita Rust (`winget install Rustlang.Rustup`) y las Visual Studio Build Tools.

## Versiones

-   `pnpm desktop:package`: el instalador, `release/Wavyn - APP Setup X.Y.Z.exe` (`installer/wavyn.nsi`, necesita NSIS:
  `winget install NSIS.NSIS`).
-   `pnpm desktop:dist`: lo empaqueta y lo publica (bcknd y el aviso en Redis).

La aplicación se actualiza sola: la página `/update` descarga el instalador y la aplicación de escritorio
lo ejecuta en silencio, se cierra y vuelve a abrirse al terminar. El instalador se instala sobre cualquier versión
anterior (misma carpeta, mismas claves del registro), quita lo que dejara en el registro y conserva los datos.

## Licencia

[GPL-3.0](LICENSE). El nombre y el logo de Wavyn, y las imágenes y marcas de otras plataformas (los bits de Twitch
y las insignias de Kick, por ejemplo), no están incluidos: son de sus dueños.
