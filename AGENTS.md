# AGENTS.md

This file is the working guide for agents on this project. Read it before changing code and follow these project contracts.

## Agent Behavior and Token Rules

- Treat this file as the permanent instruction source for this repository.
- Behave as if `/caveman full` is active by default.
- Keep responses short, direct, and practical.
- Always respond in English unless the user explicitly asks for another language.
- Minimize token usage.
- Do not over-explain.
- Do not repeat obvious details.
- Do not scan the whole repository unless explicitly requested.
- Read only the minimum files required for the current task.
- Prefer targeted patches over full-file rewrites.
- Do not paste full files unless explicitly requested.
- Do not make broad refactors unless explicitly requested.

## Planning and Change Control

- Before changing code, provide a short plan unless the user explicitly says to apply changes directly.
- The plan must state:
  - which files need inspection
  - which files may change
  - why each change is needed
- Do not modify files during the planning step.
- After the user confirms, apply only the approved changes.
- Never change unrelated code, styles, layout, data, text, routes, storage keys, or dependencies.
- Never perform cleanup, renaming, restructuring, or refactoring unless requested.
- Always preserve the existing UI, behavior, business logic, and project conventions.

## Project Snapshot

- The app is a Persian, right-to-left project management dashboard.
- Main stack: React 19, TypeScript, Vite 7, Tailwind CSS 4, Chart.js, ExcelJS, and Zod.
- Main app areas are login, home, dashboard, reporting, and admin. Routing is mostly managed through browser history and app state.
- Core dashboard data comes from `src/data/dashboardData.ts`; public mode data comes from `src/data/dashboard.public.json`.
- Browser persistence uses localStorage/sessionStorage. The assumed dashboard data API endpoint is `/api/dashboard-data`.

## Common Commands

```powershell
npm run dev
npm run build
npm run preview
```

- For final verification, run at least `npm run build`.
- For phone access on the same Wi-Fi, always run Vite with `npm run dev -- --host 0.0.0.0` so the app is reachable from LAN devices.
- If a local dev server is needed, run Vite with `npm run dev -- --host 127.0.0.1`.
- No separate automated test script is defined in `package.json`.

## Important Files

- `src/App.tsx`: Main orchestration for authentication, routing, theme, project selection, drafts, and bug reports.
- `src/types/dashboard.ts`: Data contracts for projects, filters, charts, access control, and bug reports.
- `src/hooks/useDashboardData.ts`: Dashboard data loading, persistence, and draft handling.
- `src/hooks/useDashboardFilters.ts`: Dashboard filters and selected project logic.
- `src/services/dashboardDataService.ts`: Data normalization, project derive logic, and filter option helpers.
- `src/services/dashboardStorage.ts`: Browser storage and `/api/dashboard-data` fetch/write helpers.
- `src/services/dashboardExcelService.ts` and `src/services/excel/*`: Excel import/export for admin and reporting.
- `src/screens/*`: Main screens.
- `src/components/*`: Shared UI, layout, dashboard cards, charts, forms, and bug report modal.
- `src/index.css`: Tailwind setup, Vazirmatn font, RTL behavior, dark mode, responsive fixes, and global styles.

## Coding Guidelines

- Follow existing project patterns. Add new abstractions only when they clearly reduce complexity or duplication.
- Route dashboard data through the existing services so normalization and derive logic are preserved.
- For data changes, use `DashboardData` and `ProjectRecord` in `src/types/dashboard.ts` as the source contracts.
- UI changes must account for RTL layout, Persian app text, mobile behavior, and dark mode.
- Tailwind classes in JSX are the dominant project style. Change global CSS only for global behavior or necessary overrides.
- Avoid unrelated changes and broad refactors.
- Add comments only for non-obvious logic.

## Patch-Only Rules

- Default to the smallest possible patch.
- Do not rewrite entire files unless explicitly requested.
- Do not regenerate a component from scratch if a small edit is enough.
- Do not change formatting across a whole file unless requested.
- Do not convert existing code style to a different style.
- If only one function or component needs a fix, edit only that part.
- After changes, summarize changed files and reasons only.

## Language, RTL, and Encoding Rules

- The app UI is Persian and uses `dir="rtl"`. Text, spacing, alignment, and icon/text order must remain correct for RTL.
- Agent responses should be in English by default.
- Keep all text files UTF-8.
- Persian app text must never be converted to mojibake such as `Ø§`, `Ù`, `â€`, or unreadable replacement characters.
- Persian app text must remain readable as normal UTF-8 Persian text.
- Do not convert Persian strings to Unicode escape sequences.
- Do not replace Persian UI text with English unless explicitly requested.
- Preserve Persian punctuation and labels unless the user requests changes.
- Prefer `apply_patch` for edits.
- Do not use classic PowerShell `Get-Content | Set-Content` or `.Replace(...) | Set-Content` on files containing Persian text unless encoding is explicitly and correctly handled.
- If PowerShell must write a text file, write UTF-8 explicitly:

```powershell
[System.IO.File]::WriteAllText($path, $content, [System.Text.UTF8Encoding]::new($false))
```

- Do not use `Set-Content` without `-Encoding utf8`.
- After changing files that contain Persian text, run `rg -n "Ø|Ù|â€|���" src AGENTS.md` and confirm no mojibake was introduced.
- If a terminal displays Persian incorrectly, do not trust the terminal rendering as the source of truth. Verify through UTF-8-safe reads, build output, or the browser UI.

## PowerShell and Terminal Rules

PowerShell on Windows may display Persian incorrectly even when source files are valid UTF-8.

- If Persian output looks corrupted in PowerShell, assume terminal encoding issue first.
- Never modify source code only because Persian text looks corrupted in PowerShell.
- Never rewrite files only to fix terminal rendering.
- Never escape Persian text just to make PowerShell output readable.
- Never replace Persian labels because of terminal output.
- PowerShell output is not a reliable validation method for Persian UI rendering.
- Prefer browser validation, screenshots, or Playwright-style visual checks for Persian UI.

Before running commands that may print Persian text, prefer setting UTF-8:

```powershell
$OutputEncoding = [System.Text.UTF8Encoding]::new()
[Console]::InputEncoding  = [System.Text.UTF8Encoding]::new()
[Console]::OutputEncoding = [System.Text.UTF8Encoding]::new()
chcp 65001 > $null
```

If terminal output is still corrupted:

- Do not change source code.
- Validate Persian text in browser instead.
- Report it as a terminal encoding limitation.

## Data and Persistence Notes

- `loadDashboardData` reads localStorage first in development and falls back to `initialDashboardData`.
- In production, avoid trusting stale browser-stored dashboard data as the initial source of truth.
- `useDashboardData` attempts to fetch `/api/dashboard-data` after mount and normalizes remote data.
- `writeDashboardData` updates browser storage and posts to `/api/dashboard-data`.
- Reporting project changes may be stored as temporary drafts. Do not remove or rename localStorage keys casually; that can break preview workflows.
- Bug reports are stored in dashboard data with screenshot context, filter state, and attachments.

## UI and UX Notes

- The design system is operational/dashboard-oriented: dense, scannable, and practical.
- Cards, tables, filters, modals, and charts must not overflow or overlap on mobile.
- Whenever the user has unsaved edits, navigation between menus, tabs, subtabs, or away from the page must show the existing `ConfirmModal` in the app's style. The user must have a chance to save.
- Check light and dark mode for UI changes.
- The primary font is `Vazirmatn`, imported in `src/index.css`.
- Use the existing icon pattern in `src/components/icons`.
- Do not change existing dashboard cards, KPI labels, chart data, chart colors, filters, dropdowns, sidebar, tabs, or responsive behavior unless requested.
- Do not change global spacing, colors, fonts, borders, shadows, or layout unless requested.
- Scope styling changes to the requested component or area.

## Browser Validation Rules

For Persian UI, dashboards, layout, and RTL rendering:

- If Persian text appears corrupted in PowerShell, assume it is a terminal encoding issue.
- Never modify source files because of terminal encoding.
- Validate Persian UI in the browser instead.
- Prefer browser validation over PowerShell output.
- Prefer visual inspection, screenshots, or browser-based checks.
- Do not trust terminal logs for Persian rendering.
- Do not change source code based only on corrupted terminal output.

For UI issues, validate with:

```powershell
npm run dev
```

Then inspect in browser.

If phone/mobile validation is needed, use:

```powershell
npm run dev -- --host 0.0.0.0
```

## Excel and Import/Export Notes

- ExcelJS logic is split under `src/services/excel`.
- Apply import/export changes in the Excel service layer.
- Review `exceljsDefinedNamesPatch.ts` and the references/text/rows helpers before changing workbook handling.
- Excel output must remain compatible with reporting forms and admin structure.

## Dependency Rules

- Do not add packages unless the user approves.
- Do not update packages unless requested.
- Do not change lockfiles unless dependency changes are approved.
- Do not switch package managers.
- Use the existing package manager detected from the repository lockfile.

## Git Rules

Before changing files, check:

```powershell
git status
```

After changing files, check:

```powershell
git diff
git status
```

Rules:

- Do not revert unrelated user changes.
- Do not commit automatically unless explicitly requested.
- Do not push automatically unless explicitly requested.
- If any unrelated file changed, report it and revert only your own unrelated change.
- End every work-related final response with a suggested commit message.

Suggested commit message style:

```text
fix: update requested dashboard section
```

or:

```text
feat: add requested admin sidebar items
```

## Before Finishing

- do not Run `npm run build` and report the result.
- If UI changed, verify the app in a browser or at least with a dev server.
- End every work-related final response with a suggested commit message.

## Final Response Format

After work is done, respond concisely in English:

```text
Done.

Changed files:
- path/to/file.tsx: short reason

Validation:
- npm run build: passed/failed

Suggested commit:
fix: short description
```

Avoid long explanations unless the user asks.

## Highest Priority User Preferences

- Agent responses should be in English by default.
- Behave like `/caveman full`.
- Minimize token usage.
- Read current project state before coding.
- Keep changes strictly limited to the request.
- Prefer small patches over full-file rewrites.
- Do not change unrelated styles, text, logic, or structure.
- Do not treat corrupted Persian in PowerShell as a code issue.
- Browser validation is more reliable than terminal output for Persian and RTL UI.
- Avoid horizontal scrolling in all UI wherever possible; prefer responsive, wrapping, or adaptive layouts.

## Code Search Rules

- Start from the primary file directly related to the request.
- Read only the primary file first.
- Inspect direct imports only if the requested change cannot be completed safely in the primary file.
- If an imported file must change, inspect only the specific exported function/component/type used by the primary file.
- Follow at most one additional import level only when required for build or type safety.
- Stop searching as soon as the minimal safe patch is identified.
- Do not run broad repository searches or read unrelated files.
- Do not inspect validation, utilities, services, charts, import/export flows, storage, routing, or other modules unless they are direct dependencies of the requested change.
- Do not investigate alternative implementations or fallback paths unless explicitly requested.
- Prefer the smallest possible patch. Never refactor unrelated code.
- If more than two import levels are required, stop and explain why before continuing.
- Do not describe your plan, reasoning, or next steps.
- Do not narrate your work (e.g. "Need...", "Plan...", "Checking...", "I'll...", "One more fix...", "Bad news...").
- Read each file only once unless the previous edit changed it.
- Do not re-run searches on files already identified.
- After identifying the target files, start editing immediately.
- Do not print progress updates between edits.
- If a patch fails, retry silently.
- Do not explain implementation decisions unless explicitly asked.
- Keep all internal output under 5 short lines before editing.
