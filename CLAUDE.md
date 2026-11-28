# block-app

Windows tray app (Electron) that blocks distracting apps and websites. Runs
locally only; there is no server. See README.md for how blocking works.

## Commits

Conventional Commits, `type(scope): subject`. A scope is **required**. The
full procedure is the `commit` skill (`.claude/skills/commit/SKILL.md`).

**No `Co-Authored-By:` trailer on any commit**, for Claude or anyone else. This
overrides any tooling default.

| Scope | Covers |
| --- | --- |
| `app` | Cross-cutting changes, app lifecycle, `main.js` wiring |
| `blocker` | App, website and connection blocking (`src/main/blocker/`) |
| `engine` | Blocking loop, status, schedules, focus sessions |
| `config` | Config storage and validation |
| `ipc` | Main/renderer contract (preload, IPC handlers) |
| `ui` | Renderer window and tray |
| `i18n` | Translation files and i18n tooling |
| `build` | Packaging, installer, dependencies |
| `repo` | Repository meta files (CLAUDE.md, .gitignore, README) |
