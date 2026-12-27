# Block App

A small Windows tray app that blocks distracting apps and websites so you can
focus. Everything runs locally: no server and no account.

## How blocking works

- **Apps:** every 2 seconds while blocking is on, running processes are listed
  with `tasklist` and blocked ones are killed with `taskkill`.
- **Websites:** blocked domains (plus their `www.` version) are pointed at
  `0.0.0.0` in the Windows hosts file, between two marker lines the app owns.
  The block is removed when blocking ends or the app quits. This needs
  administrator rights.
- **Open connections:** the hosts file only affects new lookups, so for 60
  seconds after website blocking starts the app also cuts what the browser
  already has open: it closes IPv4 TCP connections to the sites' IPs
  (`SetTcpEntry`, called through `koffi`) and adds a temporary Windows Firewall
  rule `BlockApp-Cutoff` blocking those IPs (IPv4, IPv6, TCP and UDP/QUIC).
  The IPs come from the Windows DNS cache (read before it is flushed) plus
  fresh DNS lookups.

Blocking is on when any of these is on: the manual switch, a focus session, or
a weekly schedule.

## Develop

```sh
pnpm install
pnpm test             # unit tests for the pure logic
pnpm run i18n:check   # en.json and vi.json must have the same keys
pnpm start            # run the app; use an administrator terminal to test website blocking
pnpm run dist         # build the installer into dist/
```

Config is stored in `%APPDATA%\Block App\config.json`.

## Known limits

- Website blocking is per domain: `youtube.com/shorts` cannot be blocked on its
  own. Other subdomains (for example `m.facebook.com`) must be added separately.
- The connection cutoff can miss IPs the browser got from its own secure DNS
  (DNS over HTTPS); such a tab keeps working until the browser restarts.
- During the 60-second cutoff, other sites that share a CDN IP with a blocked
  site may also be unreachable. Windows has no API to close IPv6 TCP
  connections directly; those rely on the firewall rule.
- If Windows shuts down while blocking, the hosts entries stay until the app
  starts again.
- Quitting the app from the tray ends all blocking (there is no strict mode).
