# DESIGN.md

This file is the design, UX, and frontend architecture contract for the Dashboard project.

Read this file together with `AGENTS.md` before changing UI, frontend structure, or component architecture.

Dashboard is a Persian RTL enterprise project-management application. The UI must stay professional, calm, data-focused, readable, maintainable, and safe to extend over time.

---

## 1. Product Direction

The product is an operational dashboard, not a decorative landing page.

Preferred style:

- Premium enterprise dashboard
- Apple-like clarity
- Calm visual language
- Soft surfaces
- Consistent card system
- Clear hierarchy
- Minimal visual noise
- Strong RTL and Persian typography support

Use decoration only when it improves understanding.

---

## 2. Non-Negotiable Rules

- Inspect the actual current files before changing anything.
- Keep Persian text readable and UTF-8 safe.
- Keep RTL behavior intact.
- Keep Vazirmatn as the main Persian font.
- Keep dark mode and mobile behavior working.
- Do not change business logic during visual work.
- Do not change data contracts, storage keys, routes, filters, permissions, or workflows unless explicitly requested.
- Do not rewrite full files when a targeted patch is enough.
- Do not create new components unless there is a clear architectural reason.
- Prefer reusing or extending existing components.

---

## 3. Stack Awareness

Current frontend stack:

- React
- TypeScript
- Vite
- Tailwind CSS v4
- Chart.js
- ExcelJS
- Zod
- Persian RTL UI
- Vazirmatn font

Tailwind classes in JSX are the dominant styling method.

Use global CSS only for theme tokens, base rules, shared utilities, RTL-safe behavior, browser fixes, and styles that cannot be safely expressed in JSX.

---

## 4. Clean Architecture Philosophy

The codebase must stay easy to modify after many future changes.

Prefer:

- Small focused files
- Explicit data flow
- Existing project patterns
- Domain-based organization
- Simple readable components
- Services for business/data logic
- Hooks for stateful behavior
- Components for UI rendering
- Types for shared contracts

Avoid:

- Premature abstractions
- Very generic components without proven reuse
- Deep prop chains
- Large screen files with mixed responsibilities
- Duplicated UI patterns
- Hidden side effects inside UI components

---

## 5. File Length Rules

Large files increase risk. Keep files readable.

Soft targets:

| File type | Preferred | Warning |
|---|---:|---:|
| Screen | 250-450 lines | 600+ lines |
| Component | 80-220 lines | 300+ lines |
| Hook | 80-220 lines | 300+ lines |
| Service | 150-350 lines | 500+ lines |
| Type file | flexible | 700+ lines |
| CSS file | flexible | 700+ lines |

These are guidance limits, not automatic reasons to split files.

If a file is long, do not immediately create random components. First identify responsibilities and check existing components, hooks, and services.

---

## 6. Special Rule for `src/App.tsx`

`src/App.tsx` is an orchestration file.

It may coordinate authentication, routing, theme, selected project, drafts, modals, dashboard data, and screen transitions.

It must not become a dumping ground for feature-specific UI, business calculations, long workflow logic, or screen-specific rendering.

When a change would make `App.tsx` longer, prefer moving isolated responsibilities to:

- `src/hooks/*` for stateful behavior
- `src/services/*` for pure logic and data operations
- `src/screens/*` for screen-level rendering
- `src/components/*` for reusable UI
- `src/types/*` for shared contracts

Do not broadly refactor `App.tsx` during unrelated tasks. If only a small patch is needed, keep it small.

---

## 7. Component Creation Rules

A new component is justified only when it clearly improves maintainability.

Create a component when:

- The UI block is reused.
- The block has one clear responsibility.
- The parent file becomes significantly easier to read.
- The block has its own meaningful interaction or layout.
- The block represents a stable product concept.

Do not create a component when:

- It is only used once and is very small.
- It only hides simple JSX.
- It needs many unrelated props from the parent.
- It duplicates an existing component.
- It makes data flow harder to follow.

Preferred order before creating anything new:

1. Reuse an existing component.
2. Extend an existing component with a small safe prop.
3. Compose existing components.
4. Create a domain-specific component.
5. Create a shared generic component only after repeated real use.

---

## 8. Reusable Component Rules

Reusable does not mean overly generic.

Good reusable components have a stable purpose and small API.

Examples of good reusable concepts:

- Cards
- Buttons
- Badges
- Empty states
- Confirm modals
- Chart containers
- Table shells
- Filter controls
- Field wrappers

Avoid components like:

- `SuperCard` with many unrelated props
- Generic layout wrappers that hide simple JSX
- Components that switch between many unrelated product modes
- Duplicates of existing components with small styling differences

When extending an existing component:

- Preserve default behavior.
- Add the smallest safe prop.
- Avoid renaming existing props.
- Avoid changing existing call sites unless needed.

---

## 9. Responsibility Boundaries

### `src/screens/*`

Screen composition, screen layout, and screen-specific orchestration.

Screens should not contain large business calculations or reusable UI logic.

### `src/components/*`

Reusable or domain UI components.

Components should mostly render UI and handle local interactions.

### `src/hooks/*`

Reusable stateful behavior, effects, derived state, and orchestration that is not purely visual.

Hooks must not render JSX.

### `src/services/*`

Business logic, data normalization, calculations, storage helpers, import/export, workflow helpers, and pure utilities.

### `src/types/*`

Shared TypeScript contracts.

Do not duplicate shared domain types locally.

### `src/styles/*`

Theme tokens, design system utilities, and stable global styling.

Do not place one-off page styles here unless they are intentionally global.

---

## 10. Refactor Rules

Refactoring must be scoped and intentional.

Before refactoring, explain:

- What problem is being solved
- Which files will change
- Why the change is safer than leaving code as-is
- How behavior will remain unchanged
- How the result will be validated

Do not mix unrelated refactors with feature work.

Do not rename files, props, routes, storage keys, types, or data fields casually.

Prefer one focused change at a time.

---

## 11. Clean Code Rules

- Use descriptive names.
- Keep functions focused.
- Keep JSX readable.
- Avoid deeply nested ternaries.
- Avoid long inline calculations inside JSX.
- Extract repeated formatting or calculations into named helpers.
- Extract state/effects into hooks when they form a separate concern.
- Avoid unnecessary `useMemo` and `useCallback` if they reduce readability.
- Add comments only for non-obvious logic.
- Do not duplicate formatting logic across screens.

---

## 12. State Rules

- Keep state close to where it is used.
- Lift state only when multiple components truly need it.
- Do not store derived values in state when they can be computed safely.
- Do not duplicate the same state across parent and child.
- Do not add browser storage keys without a clear reason.
- Do not rename existing storage keys without an approved migration.

---

## 13. Visual Design Rules

The UI must prioritize clarity.

Use:

- Neutral backgrounds
- Soft card surfaces
- Subtle borders
- Consistent spacing
- Clear hierarchy
- Muted secondary text
- Semantic status colors

Avoid:

- Random colors
- Heavy shadows
- Decorative gradients in normal dashboard cards
- Too many accent colors
- Dense visual noise
- Inconsistent card shapes

Each section should make it clear what the user is seeing and what action, if any, is expected.

---

## 14. Typography Rules

- Use Vazirmatn for Persian UI.
- Do not replace Persian typography with SF Pro or English-first fonts.
- Avoid very thin Persian body text.
- Use strong weights only for hierarchy.
- Keep font scale limited and consistent.
- Keep numbers readable in dashboards.
- Keep English technical identifiers readable in LTR context where needed.

---

## 15. RTL Rules

The app is RTL by default.

- Keep `dir="rtl"` behavior correct.
- Use logical spacing where possible.
- Avoid hardcoded `left` and `right` unless the behavior is intentionally physical.
- Ensure icon/text order feels natural in Persian.
- Keep numbers, codes, filenames, and English identifiers readable.
- Never convert Persian text to Unicode escape sequences.

---

## 16. Layout Rules

- Use consistent spacing.
- Prefer existing grid/flex patterns.
- Avoid unnecessary nested wrappers.
- Avoid fixed widths that break mobile.
- Cards must align cleanly in responsive grids.
- Main content must respect sidebar and mobile spacing.
- Sticky elements must not hide modal or form actions.
- Bug-report screenshot areas must remain stable.

---

## 17. Card Rules

Cards are a core visual primitive.

Preferred card style:

- Soft surface
- Subtle border
- Large radius
- No heavy shadow
- Consistent padding
- Clear title area
- Good light/dark contrast

Do not create multiple competing card styles.

If a new card style is needed, first inspect existing card components.

---

## 18. Button Rules

Buttons must communicate hierarchy.

- One primary CTA per visual zone where possible.
- Primary actions use the strongest visual emphasis.
- Secondary actions use neutral styling.
- Destructive actions must be visually distinct.
- Do not change behavior while changing style.
- Do not remove disabled or loading states.
- Do not overuse the primary action color.

---

## 19. Forms and Reporting Rules

Forms must be predictable and easy to scan.

Each form section should have:

- Clear title
- Grouped fields
- Visible validation
- Stable action area

Do not hide important actions below the mobile viewport.

Do not change field mapping, draft behavior, preview behavior, validation, or approval flow during visual changes.

---

## 20. Tables

Tables are enterprise tools.

They must remain dense, readable, and stable.

Keep:

- Clear headers
- Horizontal scroll when needed
- Consistent cell padding
- Numeric readability
- Empty states
- RTL-safe layout

Do not remove sorting, filtering, or selection behavior during style work.

---

## 21. Charts

Charts must support decisions.

- Do not use 3D charts.
- Do not overload charts with colors.
- Keep labels and tooltips readable in Persian.
- Keep chart containers dimensionally stable.
- Prevent mobile overflow.
- Do not change chart data, formulas, or calculations during style work.

---

## 22. Dashboard Rules

Dashboard priority order:

1. Key metrics
2. Budget and financial status
3. Progress status
4. S-Curve and trend charts
5. Supporting project details

Do not change KPI formulas, budget logic, progress logic, filters, date ranges, bug-report context, or approval preview behavior during visual work.

---

## 23. Admin Rules

Admin pages prioritize control, precision, and density.

- Prefer tables and structured forms.
- Avoid oversized decorative cards.
- Keep action areas clear.
- Keep destructive actions protected.
- Do not change roles, permissions, or access logic during UI work.

---

## 24. Login Rules

The login screen may be more expressive, but it must remain reliable.

Do not change:

- Login logic
- Validation behavior
- Routing behavior
- Persian text
- Mobile responsiveness

Keep the login screen visually connected to the rest of the product.

---

## 25. Modal Rules

Modals must work on mobile.

- Action buttons must remain visible.
- Content must scroll when needed.
- Overlays must not exceed viewport height.
- Existing confirmation and bug-report flows must remain intact.

---

## 26. Dark Mode Rules

Dark mode must remain usable.

When adding or changing styles, check:

- Text contrast
- Card surfaces
- Borders
- Inputs
- Charts
- Disabled states
- Modal readability

Do not optimize light mode while breaking dark mode.

---

## 27. Accessibility Rules

- Use real buttons for actions.
- Inputs must have labels.
- Icon-only buttons need accessible labels.
- Do not remove focus states.
- Do not rely on color alone for status.
- Respect reduced-motion preferences where applicable.

---

## 28. Motion Rules

Use motion sparingly.

Good motion:

- Short hover transitions
- Subtle modal entry
- Loading feedback

Avoid long, bouncy, distracting, or screenshot-breaking animations.

---

## 29. Performance Rules

- Do not add heavy dependencies for simple UI work.
- Do not increase bundle size without approval.
- Keep expensive calculations out of hot render paths.
- Keep data processing in services when appropriate.
- Avoid unnecessary rerenders caused by unstable props.

---

## 30. Long File Decision Checklist

Before making a long file longer, answer:

1. What responsibility is being added?
2. Does an existing component/hook/service already own this responsibility?
3. Can an existing component be reused or extended?
4. Would extraction reduce complexity or create prop noise?
5. Is the refactor directly related to the user request?
6. Can the change be done as a small patch?

If unclear, do not refactor broadly.

---

## 31. Component Extraction Checklist

Create a new component only if most answers are yes:

- It has one clear responsibility.
- It reduces parent complexity.
- It avoids duplicating existing components.
- It has a small understandable prop API.
- It belongs in a clear domain folder.
- It preserves RTL, mobile, and dark mode.
- It has no hidden side effects.

If not, keep the code local or improve an existing component.

---

## 32. Required Agent Plan for Architecture Work

For architecture, long-file, or componentization work, the plan must include:

- Files to inspect
- Files likely to change
- Existing components that may be reused
- Whether a new component is truly needed
- Why reuse is not enough, if creating a new component
- How behavior will remain unchanged
- Validation steps

---

## 33. Codex Prompt Contract

When asking Codex to work on this project, use this instruction:

```text
Follow AGENTS.md and DESIGN.md.
Inspect the current code before editing.
Keep changes scoped.
Do not create new components unless justified.
Prefer reusing or extending existing components.
Do not make long files longer when a clean extraction is safer.
Do not refactor unrelated code.
Keep RTL, Persian text, dark mode, mobile behavior, and existing business logic intact.
Run npm run build if code changes are made.
```

---

## 34. Final Summary Contract

After work, summarize:

- Changed files
- Why each file changed
- Whether a new component was created
- Why it was necessary, if created
- Which existing components were reused or extended
- Validation result
- Remaining risks
- Suggested commit message

---

## 35. Highest Priority Goal

The Dashboard codebase must stay easy to work on after months of changes.

The code must remain:

- Clear
- Modular
- Predictable
- RTL-safe
- Type-safe
- Reusable where useful
- Not over-abstracted
- Not duplicated
- Easy for both humans and Codex to modify safely
