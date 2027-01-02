<div align="center">

<a href="README.md"><img src="docs/readme/flags/en-active.svg" height="28" alt="English"></a> <a href="docs/readme/README.es.md"><img src="docs/readme/flags/es.svg" height="28" alt="Español"></a>

<img src="public/icon.png" alt="Wavyn - APP logo" width="112">

# Wavyn - APP

OBS overlays, alerts and a single chat for your Twitch, Kick and YouTube streams.

[![version](https://img.shields.io/badge/version-1.23.0-blue?style=for-the-badge&logo=github)](https://bcknd.xtomanuel.dev/wavyn-app/download)
[![License: GPL-3.0](https://img.shields.io/badge/license-GPL--3.0-green?style=for-the-badge)](LICENSE)

[![Download for Windows](https://img.shields.io/badge/Download_for_Windows-3978f6?style=for-the-badge&logo=data:image/svg%2bxml;base64,PHN2ZyB4bWxucz0naHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmcnIHZpZXdCb3g9JzAgMCAyNCAyNCcgZmlsbD0nI2ZmZic%2BPHBhdGggZD0nTTAgMGgxMXYxMUgwek0xMyAwaDExdjExSDEzek0wIDEzaDExdjExSDB6TTEzIDEzaDExdjExSDEzeicvPjwvc3ZnPg%3D%3D&logoColor=white)](https://bcknd.xtomanuel.dev/wavyn-app/download)
[![Changes in each version](https://img.shields.io/badge/Changes_in_each_version-30363d?style=for-the-badge&logo=keepachangelog&logoColor=white)](https://github.com/Wavyn-Software/Wavyn-APP/releases)
[![Report a problem](https://img.shields.io/badge/Report_a_problem-c93c37?style=for-the-badge&logo=github&logoColor=white)](https://github.com/Wavyn-Software/Wavyn-APP/issues)

</div>

## What it does

Wavyn - APP is a desktop app for streamers. It stays in the Windows notification area and serves the overlays from your own
PC; in OBS you add them as browser sources, and its panels as docks.

| For the stream | What it shows |
| --- | --- |
| **Alerts** | The events of the stream, with images, sound and text-to-speech. |
| **Chats** | Four layouts: normal, vertical, single-line and WhatsApp style. |
| **Polls and predictions** | The ones running on Twitch, with the votes or the points bet, and the result. |
| **Screens** | Starting Soon, Be Right Back and Ending. |
| **Events and social media** | A featured event and your social accounts, shown in turn. |

| For you | What you can do |
| --- | --- |
| **Multi Chat** | Read and moderate the chats of all three platforms in one place. |
| **Activity feed** | See every event, with filters and search. |
| **Moderation** | Check who did what: bans and timeouts, deleted messages, AutoMod and chat modes. |

Each overlay is set up in the app, and OBS shows the changes right away. If you need more, some of them accept your own code,
with a built-in editor and as many saved designs as you want.

> What you can do on each platform depends on its API. Polls and predictions, for example, are only for Twitch.

## Getting started

1. [Download the installer](https://bcknd.xtomanuel.dev/wavyn-app/download) and open it.
2. Connect your accounts in the **Dashboard**. Alerts and chat arrive through StreamElements.
3. In OBS, add a **browser** source with the address of the overlay:

    | Overlay | Address |
    | --- | --- |
    | Alerts | `http://localhost:5180/alerts` |
    | Chat | `http://localhost:5180/chat` |
    | Vertical chat | `http://localhost:5180/vertical-chat` |
    | Single-line chat | `http://localhost:5180/lineal-chat` |
    | WhatsApp chat | `http://localhost:5180/wa-chat` |
    | Polls | `http://localhost:5180/polls` |
    | Predictions | `http://localhost:5180/predictions` |
    | Timers | `http://localhost:5180/timers` |
    | Text to speech | `http://localhost:5180/tts` |
    | Social media | `http://localhost:5180/social-media` |
    | Event | `http://localhost:5180/event` |
    | Screens | `http://localhost:5180/starting-soon`, `/be-right-back` and `/ending` |

4. To have a panel inside OBS, add a **browser dock** with `http://localhost:5180/panel/` and the name of the section; for
   example, `http://localhost:5180/panel/multi-chat`.

In the settings you can choose which programs open with Wavyn (OBS, Streamer.bot, Discord...) and how: in a window, maximized,
minimized or in the notification area, if the program allows it. The ones already open are left alone. You
can also choose which ones open when you open another program: with OBS, for example, Streamer.bot and Discord.

The overlays only work while the app is open. It tells you when there is a new version, and you can install it from the
**Update** page without losing your data.

## Stream Deck and other programs

Pause the alerts, control the timers or show an overlay with a button that also shows how each one is:

| Program | Plugin |
| --- | --- |
| [Elgato Stream Deck](https://www.elgato.com/downloads) and [MiraBox Stream Dock](https://mirabox.net/pages/download) | [Wavyn-Stream-Deck](https://github.com/Wavyn-Software/Wavyn-Stream-Deck) |
| [Macro Deck 3](https://macro-deck.app/) | [Wavyn-Macro-Deck](https://github.com/Wavyn-Software/Wavyn-Macro-Deck) |

Any other program that makes HTTP requests works too: the **Stream Deck and other programs** page of the app has the address of
everything you can control.

## Your data

The settings, the history and the accounts are stored on your PC, in `%APPDATA%\Wavyn-APP`. The logs are in
`%APPDATA%\Wavyn - APP\logs`.

The app also uses the Wavyn server, whose code is not public, to connect the accounts, receive the
events from Kick, look for updates and share the moderation history with the moderators of your channel. You can turn off that
sharing in the settings.

If the app fails, it sends the error to [Sentry](https://sentry.io/), with its version, the Windows version and the
data that caused it (for example, the StreamElements event, with the name and message of the viewer), so it can be fixed.
You can turn this off when installing it or in the settings.

## Code signing policy

The installers are not signed yet, so Windows may show a warning when you open them. We are preparing it: free code signing
provided by [SignPath.io](https://about.signpath.io), certificate by [SignPath Foundation](https://signpath.org).

- Only what [GitHub Actions](.github/workflows/installer.yml) builds from the code of this repository is signed.
- Committers and reviewers: [members of Wavyn Software](https://github.com/orgs/Wavyn-Software/people).
- Approvers: [owners of Wavyn Software](https://github.com/orgs/Wavyn-Software/people?query=role%3Aowner). They approve each
  version by hand.
- Privacy: what the app stores and sends is in [Your data](#your-data).

## Development

You need Windows, [Node.js](https://nodejs.org/), [pnpm](https://pnpm.io/), [Rust](https://rustup.rs/) and the Visual Studio
Build Tools.

```bash
git clone -b dev https://github.com/Wavyn-Software/Wavyn-APP.git
cd Wavyn-APP
pnpm install
pnpm desktop:dev
```

`pnpm desktop:dev` opens the app without installing it. The interface reloads when you change it, and the Rust part is rebuilt
automatically.

| Command | What it does |
| --- | --- |
| `pnpm typecheck` | Checks the types of the interface. |
| `pnpm build` | Builds the interface in `build/client`. |
| `pnpm server-data` | Copies the default settings and the voices to the server. Run it after changing them in `shared/`. |
| `cargo test` (in `desktop/`) | Runs the tests of the desktop app. |
| `pnpm desktop:package` | Creates the installer in `release/`. It needs NSIS: `winget install NSIS.NSIS`. |

### How it is built

| Folder | Contents |
| --- | --- |
| `src/` | The interface: a React Router SPA with the overlays, the panels and the settings. |
| `desktop/` | The app, in Rust: the window, the tray icon and the updates. |
| `desktop/src/server/` | The server, inside the same exe: the connections to the platforms, the SQLite database, the API (`/api`, port 5180) and the WebSocket of the overlays (port 5181). |
| `desktop/src/server/programs/` | The programs that open with Wavyn or with another program. To add one, edit `catalog.rs`. |
| `shared/` | The models and the default settings of the overlays. |
| `installer/` | The NSIS installer. |

The components shared with the other apps are in [Wavyn - Core](https://github.com/Wavyn-Software/Wavyn-Core).

## Contributing

Bugs and ideas go in the [issues](https://github.com/Wavyn-Software/Wavyn-APP/issues), in English or Spanish. To change the
code, open a pull request to `dev` once `pnpm typecheck` and `pnpm build` pass; if you touch `desktop/`, also `cargo fmt`,
`cargo clippy` and `cargo test`.

<details>
<summary>Publishing a version (maintainers)</summary>

Each push to `dev` raises the version with GitHub Actions, based on the commit messages, and creates the tag and the release.
With `[skip ci]` in the message it doesn't.

The changelog comes out in every language: Spanish from the subject of the commit, and English from a line at the end of the
message:

```text
feat(chat): emotes de 7TV en el Multi Chat

Changelog-en: feat(chat): 7TV emotes in the Multi Chat
```

`pnpm desktop:dist` merges `dev` into `main`, creates the installer, uploads it and notifies the open apps. It uses these
variables from `.env`: `WAVYN_APP_GITHUB_TOKEN`, `WAVYN_APP_SFTP_*`, `REDIS_WS_URL` and `REDIS_TOKEN`.

</details>

## Use of AI

Wavyn started as code written by hand, and it goes on with the help of AI:

| Without AI | With AI |
| --- | --- |
| The idea and the first tools for OBS. | Refactoring, optimizing and fixing the code. |
| The initial code of Wavyn - APP. | Programming new features and their tests. |
| Deciding what is made and how it has to work. | The translations of the texts. |
| Trying it in the app and asking for changes. | The documentation, the READMEs, the website and the changelog. |
| Approving each version. | The Wavyn Software logo and the images for social media. |

AI makes mistakes, in translations too. If you find a bug or a text that sounds odd, [report it](https://github.com/Wavyn-Software/Wavyn-APP/issues).

## License

[GPL-3.0](LICENSE). The Wavyn name and logo, and the images and trademarks of other platforms (Twitch bits and Kick badges, for
example), are not included: they belong to their owners.
