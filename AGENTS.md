# Agent README

This file is the working guide for agents on this project. Read it before changing code and follow these project contracts.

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

## Language, RTL, and Encoding Rules

- The app is Persian and uses `dir="rtl"`. Text, spacing, alignment, and icon/text order must remain correct for RTL.
- Keep all text files UTF-8.
- Persian app text must never be converted to mojibake such as `Ø§`, `Ù`, `â€`, or unreadable replacement characters.
- Prefer `apply_patch` for edits.
- Do not use classic PowerShell `Get-Content | Set-Content` or `.Replace(...) | Set-Content` on files containing Persian text unless encoding is explicitly and correctly handled.
- If PowerShell must write a text file, write UTF-8 explicitly:

```powershell
[System.IO.File]::WriteAllText($path, $content, [System.Text.UTF8Encoding]::new($false))
```

- Do not use `Set-Content` without `-Encoding utf8`.
- After changing files that contain Persian text, run `rg -n "Ø|Ù|â€|���" src AGENTS.md` and confirm no mojibake was introduced.
- If a terminal displays Persian incorrectly, do not trust the terminal rendering as the source of truth. Verify through UTF-8-safe reads, build output, or the browser UI.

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

## Excel and Import/Export Notes

- ExcelJS logic is split under `src/services/excel`.
- Apply import/export changes in the Excel service layer.
- Review `exceljsDefinedNamesPatch.ts` and the references/text/rows helpers before changing workbook handling.
- Excel output must remain compatible with reporting forms and admin structure.

## Before Finishing

- Run `npm run build` and report the result.
- If UI changed, verify the app in a browser or at least with a dev server.
- If build or verification could not run due to environment limitations, state the exact reason in the final response.
- Check git status and do not revert unrelated user changes.
- End every work-related final response with a suggested commit message.
