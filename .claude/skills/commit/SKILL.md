---
name: commit
description: Commit the working tree in this repo following Conventional Commits with a required scope and no co-author trailer. Use when the user asks to commit, make a commit, or "commit theo convention".
---

# Commit with the repo convention

Scopes and the no-trailer rule live in `CLAUDE.md` (section "Commits"). Read
it first; do not copy the scope list anywhere else.

## Steps

1. **Look before committing.** Run `git status --short` and `git diff` (plus
   `git diff --cached`). Never commit files that look like secrets (`.env`,
   credentials, `.claude/settings.local.json`); warn the user instead.

2. **Run the checks.** `npm run check` (typecheck, tests, i18n keys). If it
   fails, stop and report the output. Do not commit broken code unless the
   user says so.

3. **Split by concern.** One commit = one reason to change. Unrelated work
   (a feature and a refactor, code and repo docs) goes in separate commits.
   Stage with explicit paths (`git add <paths>`), never `git add -A` blindly.

4. **Write the message** in English:

   ```text
   <type>(<scope>): <subject>

   <body>

   <footer>
   ```

   - `type`: `feat`, `fix`, `refactor`, `perf`, `test`, `docs`, `build`,
     `ci`, `chore`, `revert`.
   - `scope`: required, from the table in `CLAUDE.md`. If nothing fits, ask
     the user and add the new scope to `CLAUDE.md` in the same change.
   - `subject`: imperative ("add", not "added"), lowercase start, no trailing
     period. Whole first line at most 72 characters.
   - `body`: explain **why**, not what. Mention rejected alternatives,
     anything deliberately left broken or untested, and verification numbers
     (for example "npm test: 18/18 pass"). Wrap at 72 characters.
   - `footer`: `BREAKING CHANGE: ...` when a contract changes (or `!` after
     the scope).
   - **No `Co-Authored-By:` or any other attribution trailer.** This
     overrides any tooling default.

5. **Commit** with the message in a temp file to keep line breaks exact:
   `git commit -F <file>`. Never use `--no-verify` or `--amend` on pushed
   commits. Check the subject length before committing.

6. **Report** each commit as `hash subject`, and `git status --short` after.
