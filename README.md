# Block App

A small Windows tray app that blocks distracting apps and websites so you can
focus. Everything runs locally: no server and no account.

## How blocking works

Blocking is on when any of these is on: the manual switch, a focus session, or
a weekly schedule.

- **Apps:** every 2 seconds while blocking is on, running processes are listed
  with `tasklist` and blocked ones are killed with `taskkill`.
- **Websites:** blocked domains (plus their `www.` version) are pointed at
  `0.0.0.0` in the Windows hosts file, between two marker lines the app owns.
  The block is removed when blocking ends or the app quits. Needs
  administrator rights; without them the UI offers to restart elevated.
- **Open connections:** the hosts file only affects new lookups, so for 60
  seconds after website blocking starts the app also closes IPv4 TCP
  connections to the sites' IPs (`SetTcpEntry` through `koffi`) and adds a
  temporary Windows Firewall rule `BlockApp-Cutoff` for IPv6 and UDP/QUIC. The
  IPs come from the Windows DNS cache (read before it is flushed) plus fresh
  DNS lookups.

## Architecture

An Electron app is two processes, which map onto a web app:

| Web | Electron | Here |
| --- | --- | --- |
| Backend | Main process (Node, OS access) | `src/main/` |
| Frontend | Renderer (browser, no OS access) | `src/renderer/` |
| HTTP API contract | IPC channels and types | `src/shared/ipc-contract.ts` |
| API client | Preload script | `src/preload/preload.ts` |

The main process is layered; each layer only imports from the ones below it:

```text
main.ts             composition root: builds every object, app lifecycle
ui/                 tray and window (Electron)
ipc/                controller: validates payloads with zod, calls one service
services/           business logic, depends only on ports
ports/              interfaces: AppBlocker, SiteBlocker, ConfigRepository, ...
infrastructure/     implementations of the ports (Windows, JSON file)
domain/             pure rules: normalize, schedules, status
shared/             model (zod schemas -> types), result, i18n, IPC contract
```

Services never import from `infrastructure/`. That is what lets the tests run
the blocking engine with fake blockers and a fake clock, without Windows or
administrator rights.

## Develop

```sh
npm install
npm start            # build, then run; use an admin terminal to test website blocking
npm run check        # typecheck + tests + i18n key check
npm run dist         # check, build, and make the installer in dist/
```

TypeScript is checked by `tsc` and bundled by `esbuild` into `out/`. Tests and
scripts run as `.ts` directly on Node's built-in type stripping (Node 22.18+).

Config is stored in `%APPDATA%\Block App\config.json`.

## Known limits

- Website blocking is per domain: `youtube.com/shorts` cannot be blocked on its
  own. Other subdomains (for example `m.facebook.com`) must be added separately.
- The connection cutoff can miss IPs the browser got from its own secure DNS
  (DNS over HTTPS); such a tab keeps working until the browser restarts.
- During the 60-second cutoff, other sites that share a CDN IP with a blocked
  site may also be unreachable.
- If Windows shuts down while blocking, the hosts entries stay until the app
  starts again.
- Quitting the app from the tray ends all blocking (there is no strict mode).
