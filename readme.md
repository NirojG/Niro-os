# Niro_OS

A friendly browser workspace by Niroj Gautam. A welcoming home, searchable app library, and desktop-style windows bring small everyday tools together. This is a web application: it does not run operating-system commands or read files without a file selection.

A brief opening animation runs once per browser session, can be skipped with Enter workspace or Escape, and shortens when reduced motion is enabled. Its markup starts hidden, so disabled or failed JavaScript cannot trap the page behind an opening overlay. The animation never waits for a provider request or displays fabricated boot statistics.

## Run locally

Serve this directory over HTTP. For the frontend only:

```sh
python -m http.server 8770 --directory niro-os
```

Open `http://127.0.0.1:8770/`. Notes, tasks, the timer, the calculator, file reading, the HTML playground, and appearance settings work without a backend. Public information tools require an internet connection. AI and the community room need the PHP deployment configuration described in [backend security](docs/backend-security.md); a static server will show an unavailable state for them.

## Apps and data

| Tool | What it does | Data destination |
| --- | --- | --- |
| Notes / Tasks / Focus / Settings | Save personal workspace data and preferences | This browser's local storage |
| Files & shortcuts | Read an explicitly selected text file; export notes; open useful links | File contents stay in this browser |
| Calculator & converter | Parse arithmetic and convert units locally; retrieve reference exchange rates | Exchange-rate provider receives the selected currency |
| HTML playground | Run HTML/CSS/JavaScript in a sandboxed iframe; export the source | Resource/API requests are restricted by CSP; no parent-page access |
| Niro Assistant | Answer questions and open/close allowlisted workspace apps | Configured AI provider via the server; session conversation is held in memory |
| Image studio | Request an image after an explicit submit | Pollinations receives the prompt |
| Wikipedia | Retrieve a public article summary | Wikipedia receives the article title |
| Weather | Look up a city and its current weather | Open-Meteo receives the city; no IP or device location lookup |
| Market watch | Display public BTC, ETH, and SOL reference prices | CoinGecko receives a public price query |
| Video room | Join an explicitly chosen Jitsi room | Jitsi hosts the call; camera/audio start muted and permissions are requested when joining |
| Community room | Read and intentionally post public messages | The server stores public messages visible to other visitors |
| About this workspace | Explain browser capabilities and display available browser facts | Browser APIs; no fake system statistics |
| Terminal | Use documented commands to navigate and inspect this browser workspace | Local workspace operations only; no shell or computer access |

Clearing browser site data removes local notes, tasks, preferences, and the timer. Export notes before clearing data. This version imports an existing legacy `niropad_data` note when no new notes exist. Invalid saved rows are discarded safely while valid rows are preserved. A storage failure keeps the current session usable and displays an export warning.

The home quick note edits the first/selected home note rather than creating duplicate notes for every visit. Notes use a captured draft and flush it before changing notes, deleting, exporting, or closing a window. The focus timer uses a target timestamp so background-tab throttling does not accumulate timer drift.

## Frontend structure

- `index.html`: semantic shell, home, library, taskbar, and accessible navigation.
- `assets/workspace.css`: responsive layout, window/app styles, appearance presets, and reduced-motion support.
- `assets/workspace.js`: shell events, library search, home widgets, and app loading.
- `assets/apps/`: independently mounted app modules with cleanup on close.
- `assets/core/`: safe DOM construction, storage, window lifecycle, arithmetic, timer, and bounded AI actions.
- `assets/icons.js`: original inline SVG interface icons.

App modules export `mount(host, context, args)` and may return `onOpen(args)` and `destroy()`. The window manager checks the exact window instance before and after asynchronous mounting and disposes late controllers. External requests retain a timeout even when their calling app supplies its own cancellation signal.

Dynamic service replies and user text are rendered through text nodes. The only `innerHTML` assignment is the fixed internal SVG icon map. The HTML editor intentionally writes user-authored code to a separate sandbox, with no same-origin access and a restrictive content security policy. The assistant may only open/close known workspace apps, and its visible action receipts describe those actions. It cannot run commands, alter local notes, or browse private files.

## Validation

```sh
node --test niro-os/tests/frontend.test.mjs
node niro-os/scripts/frontend-check.mjs
node niro-os/scripts/check.mjs
```

The frontend tests cover arithmetic validation, unit conversion, timestamp timers, bounded agent actions, failed storage, note editing/export races, request deadlines, and asynchronous window cleanup. The PHP checks use fake service configuration; they do not call an AI provider or post to a production community room.

External services may require sign-in, configuration, availability, or provider changes. Image generation, video calls, real AI responses, and production database writes require explicit manual verification in the deployed environment. Do not claim those services are working merely because the local frontend loads.

## Attribution

Original Niro_OS concept and project by Niroj Gautam. Interface typography uses DM Sans and DM Serif Display from Google Fonts (their respective open font licenses). Public content and services remain the responsibility of Wikipedia, Open-Meteo, CoinGecko, ExchangeRate-API, Pollinations, Jitsi, and the configured AI provider. The project links to those providers where useful.
