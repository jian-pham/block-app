# block-app

Windows tray app (Electron + TypeScript) that blocks distracting apps and
websites. Runs locally only; there is no server. README.md explains how
blocking works and the layer diagram.

## Architecture rules

- `services/` and `domain/` never import from `infrastructure/`, `ui/`, `ipc/`
  or `electron`. Services depend on `ports/` interfaces only.
- Only `main.ts` (the composition root) creates concrete classes and wires them.
- Every payload from the renderer is validated in `ipc/action-controller.ts`
  against `shared/action-schemas.ts`. A new action needs a schema there and a
  handler in the controller; the type checker enforces both.
- The data model is written once, as zod schemas in `shared/model.ts`; types
  are inferred from them. Do not hand-write a second copy of a shape.
- The renderer imports only types from files that use zod, so zod stays out of
  the UI bundle. `shared/locales.ts` exists for that reason.
- No TypeScript-only runtime syntax (enums, parameter properties, namespaces):
  `erasableSyntaxOnly` is on so tests run on Node's type stripping.
- Imports use explicit `.ts` extensions.

## Commits

Conventional Commits, `type(scope): subject`. A scope is **required**. The
full procedure is the `commit` skill (`.claude/skills/commit/SKILL.md`).

**No `Co-Authored-By:` trailer on any commit**, for Claude or anyone else. This
overrides any tooling default.

| Scope | Covers |
| --- | --- |
| `app` | Cross-cutting changes, app lifecycle, `main.ts` wiring |
| `blocker` | App, website and connection blocking (`infrastructure/windows/`) |
| `engine` | Blocking loop, status, schedules, focus sessions |
| `config` | Config storage and validation |
| `ipc` | Main/renderer contract (preload, IPC controller, schemas) |
| `ui` | Renderer window and tray |
| `i18n` | Translation files and i18n tooling |
| `build` | Packaging, installer, dependencies, TypeScript/esbuild setup |
| `repo` | Repository meta files (CLAUDE.md, .gitignore, README) |
