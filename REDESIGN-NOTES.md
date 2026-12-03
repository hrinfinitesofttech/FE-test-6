# UMA TECHNO FAB ERP — Redesign Notes (Test-3)

Source of truth: `FE-ERP-UMA-Test-2` (Next.js 15, React 19, Tailwind 3). Backend, API contracts, auth,
permissions, routes and business logic are **unchanged**. All 100+ existing pages are kept.

## 1. Audit of the existing ERP (summary)

| Area | Finding |
|---|---|
| Stack | Next.js 15 App Router, React 19, Tailwind 3, Recharts, Lucide, Framer-motion; one 15k-line `ERPContext` holds all data |
| Modules | CRM & Sales, Projects, Designer/BOM, Nesting, Purchase, Store, Production, Accounting, Maintenance, HR & Payroll, Integration/360, Testing, Foundation & Admin, plus employee self-service (`/my/*`) |
| Speed problem #1 | Opening a page blocked the whole screen on "Loading data…" until **every module the page might need** (e.g. Purchase = purchase + store + projects + designer) had fully downloaded |
| Speed problem #2 | Home dashboard waited for 5 modules before showing anything |
| Speed problem #3 | 4 Google font families loaded twice (CSS `@import` + `<link>`), render-blocking |
| Speed problem #4 | `force-dynamic` on the root layout → every route rendered on demand, nothing static |
| Speed problem #5 | Expensive global CSS: universal `*:not(...)` font selector, `:has()` modal selectors |
| Design problem | Tailwind colour scales `pink/orange/indigo/violet/teal/cyan/sky/blue` were all overridden to one blue → no real warning/status colours; floating rounded "canvas" frame wasted space; mixed hard-coded hexes |

## 2. New design system — "UMA Industrial"

* **Sidebar:** deep navy `#0B1B33`, tinted active pill with teal rail, collapsible (72 px icon rail), mobile drawer.
* **Workspace:** off-white `#F4F6FA`, white cards, 1 px quiet borders, 14 px radius.
* **Primary:** teal (`brand-700 #0F766E`). **Warning:** amber. **Danger:** red. **Success:** emerald.
* **Type:** Inter (body), tabular numerals for all figures (`.erp-num`), 11.5 px uppercase eyebrow labels.
* **Tables:** quiet header, row hover tint, no wrapping, tabular figures — applied globally via zero-specificity `:where()` rules so every page inherits it.
* **Motion:** only a quick page fade; respects `prefers-reduced-motion`.
* Tokens live in `src/app/globals.css` (`:root`), `src/lib/theme-tokens.ts` (`umaPremium` theme) and `tailwind.config.ts`.
  The old hex literals (`#1F3FB0` …) in 32 files were migrated to the new brand scale.

## 3. What changed (files)

| File | Change |
|---|---|
| `src/app/globals.css` | New tokens, scoped navy sidebar, cheaper font cascade, design-system layer (tables, inputs, focus, skeletons) |
| `tailwind.config.ts` | Restored real status colours; legacy `blue/indigo/teal` classes pinned to brand teal |
| `src/lib/theme-tokens.ts` | `umaPremium` re-defined; default buttons `solid`, radius `rounded` |
| `src/components/layout/AppShell.tsx` | Flat full-bleed shell, new splash + access-restricted state |
| `src/components/layout/Sidebar.tsx` | Navy brand header, collapsed rail, footer; nav logic/permissions untouched |
| `src/components/layout/Topbar.tsx` | 56 px bar, breadcrumbs, compact search, restyled actions |
| `src/components/layout/Breadcrumbs.tsx` | **New** — built from the page registry so it matches the sidebar |
| `src/components/layout/PageLoader.tsx` | Page-shaped skeleton instead of a spinner |
| `src/components/layout/PageTransition.tsx` | Removed the extra animated progress bar |
| `src/components/ui/Kpi.tsx` | **New** — `KpiCard`, `Panel`, `StatusPill`, `EmptyState` reusable components |
| `src/app/login/page.tsx` | New split-screen login (same login logic, remember-me, caps-lock hint) |
| `src/app/page.tsx` | New executive dashboard (live data only, skeletons, honest empty states). "My workspace" view kept |
| `src/context/ERPContext.tsx` | Route loading no longer blocks on secondary modules; exposes `loadedModules` |
| `src/app/layout.tsx` | Two fonts only, no `force-dynamic` (see build notes) |
| `next.config.mjs` | `optimizePackageImports` for lucide / recharts / date-fns / framer-motion |

## 4. Performance changes

1. **Only the primary module blocks a page.** Dependencies (customers, items, projects …) load in parallel and fill in as they arrive.
2. **Dashboard opens immediately**; each widget shows a skeleton until its own module has synced (`loadedModules`).
3. Page skeleton replaces the full-screen spinner → faster perceived load.
4. Fonts: 1 request, 2 families (was 4 families × 2 requests).
5. Removed the universal-selector font engine and one render-blocking `@import`.
6. Package-import optimisation for icon / chart libraries.
7. Safety timeout for a stuck request: 25 s → 15 s.

## 5. Still recommended (needs backend work — not done here)

* Server-side pagination / search on the list APIs (store items has 2,700+ rows, all loaded client-side).
* A single `/dashboard/summary/` endpoint so the home page needs 1 request instead of 5 modules.
* DB indexes on the columns used in search / ordering.
* PythonAnywhere free/low tiers have cold-start latency — a paid always-on host is the biggest single speed-up.
* Long-term: move `ERPContext` module data to TanStack Query (cache + dedupe) one module at a time.

## 6. Test checklist

`npx tsc --noEmit` → clean · `npx next build` → succeeds · login/logout, permissions and routes untouched.

---

## 7. Round 2 — "Simple & compact" pass

**Rules applied to every list page**
1. Title + primary action on one line. No tinted banners, no "Live Cloud Sync" chips.
2. Big KPI cards → one slim `SummaryStrip` (only when it adds information).
3. Status chip rows (8 buttons) → one status dropdown inside the toolbar.
4. One toolbar: search · status · columns · density · export.
5. One line per record: ID + date, name + contact, status, icon actions with tooltips.
6. Secondary data (city, engineer, credit terms) hidden on narrower screens; Columns menu brings it back.

**Rules applied to every create / update page** (`ERPFormLayout`)
1. Title row ("Create Customer Master") + "Back to list". The duplicate in-page breadcrumb is gone (the top bar has it).
2. Numbered section cards, 3-column field grid, 36 px inputs, one label style.
3. Sticky Cancel / Save bar that stays inside the page area (it used to slide under the sidebar).
4. Primary buttons are teal everywhere (25 black "primary" buttons converted).

**Redone this round:** Leads, Enquiries, Quotations, Customers (via the shared list layout), Dashboard (4 KPIs, chart, quick actions, needs-attention, stock alerts, production jobs), and every page built on `ERPListPageLayout` (33) and `ERPFormLayout` (11).
**Not individually redesigned yet:** pages with fully custom markup (HR, Accounting vouchers, Production planning, Designer/BOM, Maintenance …) — they get the new colours, tables, inputs and buttons automatically but keep their own layout. Next candidates in order of use: Follow-ups, Visits, Customer PO, Purchase PO / Requests, Store GRN / Items, Projects.

## 8. Design spec for Figma (use these as Styles / Variables)

| Token | Value |
|---|---|
| Sidebar bg / hover / active | `#0B1B33` / `rgba(255,255,255,.07)` / `rgba(45,212,191,.16)` + 3 px `#2DD4BF` rail |
| App bg / card / border | `#F4F6FA` / `#FFFFFF` / `#E2E7EF` |
| Primary (teal) | 50 `#F0FDFA` · 100 `#CCFBF1` · 600 `#0D9488` · **700 `#0F766E`** · 800 `#115E59` |
| Warning / Danger / Success / Info | `#B45309` / `#DC2626` / `#047857` / `#0369A1` |
| Text | primary `#0F172A` · secondary `#475467` · muted `#7A8699` |
| Radius | input/button 8 px · card 12–14 px · pill 999 px |
| Type (Inter) | Page title 20/600 · Section 15/600 · Body 13/400 · Table head 11.5/700 caps · Label 12/500 |
| Heights | Input / button 36 px · table row 40–44 px · top bar 56 px |
| Spacing | 4 · 8 · 12 · 16 · 20 · 24 |
| Frames | 1440 · 1280 · 768 · 390 |

Components to build (all exist in code, names in brackets): Sidebar (`Sidebar`), Top bar + Breadcrumbs, Page header (`PageHeader`), Summary strip (`SummaryStrip`), KPI card (`KpiCard`), Panel (`Panel`), Data table + toolbar (`ERPListPageLayout`), Status pill (`StatusPill` / `StatusBadge`), Form section + fields (`ERPFormSection`, `ERPInput`, `ERPSelect`), Sticky action bar, Empty / skeleton states (`EmptyState`, `.erp-skeleton`).
An editable Figma file cannot be generated from here; the table above + the running app (`npm run dev`) are the source for building it.

---

## 9. Round 3 — Glass theme (from "UMA ERP – Glass Theme v1.1")

Implemented: tokens (light + dark), theme provider (mode system/light/dark + 4 accents, key `uma-theme`, applied before first paint), floating app bar, floating collapsible sidebar (240 → 76 px, saved with the theme), account menu with keyboard behaviour, shared glass components (`src/components/glass`: Pane, GlassPill, GlassButton, SearchBox, DetailCard, ProgressSteps), and the Enquiries screen as list + detail panes.

| Spec item | Where |
|---|---|
| Tokens / dark values | `src/app/globals.css` (bottom: "GLASS THEME") |
| ThemeProvider + boot script | `src/components/theme/GlassTheme.tsx`, `src/app/layout.tsx` |
| App bar (menu, breadcrumb, search, New Enquiry, accent picker, Light/Dark, bell, user) | `src/components/layout/Topbar.tsx` |
| Sidebar (collapse, tooltips when collapsed) | `src/components/layout/Sidebar.tsx` |
| Account menu | `src/components/layout/AccountMenu.tsx` |
| Shell | `src/components/layout/AppShell.tsx` |
| Enquiries (status folders · list · detail · progress steps) | `src/app/crm/enquiries/page.tsx` |

**Deviations from the spec (on purpose)**
* The accent drives the existing brand scale (`--crm-brand-*`) so all ~300 pages follow it; a few legacy `teal/blue-*` utility classes with `/opacity` stay fixed teal.
* Dark mode uses `html.dark` + `data-mode` (not `data-theme`), because the older theme engine already owns `data-theme`.
* The Enquiries screen keeps the global module sidebar; the status folders are tabs on top of the list instead of a second sidebar.
* On phones the sidebar stays a slide-in drawer (12 module groups would push the list off-screen if stacked).
* Other pages sit in one glass content pane with translucent cards; they are not yet split into list/detail panes. Migrate next, in the spec's order: Quotations → Sales Orders → Production → Daily Routine.
* Not done: Closed grey token is added (`--neutral`); the older "UMA Studio" theme switcher is no longer shown in the top bar.

---

## 10. Round 4 — list + detail for the whole system

`ERPListPageLayout` and `DataTable` now render **list + details** (glass panes) by default, with a view toggle (list+details | table) saved per browser (`uma-list-view`). Nothing had to be rewritten page by page:
the engine (`src/components/glass/SplitView.tsx`) reads each page's existing columns, picks the ID / title / status automatically, shows every other column as a detail card, and re-uses the page's own **Actions** cell (Create PO, View Quotation, etc.) in the detail header.

Pages that now open as list + details (≈ 35): Leads, Enquiries (custom), Quotations, Customers, Customer PO, Follow-ups, Site visits, Exhibitions, Projects list / planning, Designer jobs / BOM, Purchase requisition / requests / quotations / PO / suppliers / returns, Store items / GRN / stock / issue / return / scrap, Accounting sales & purchase invoices, HR employees, Users, Departments, Assets, Gate pass, Audit logs, Numbering.

Still table / dashboard style (they get the glass shell, dark mode, accents and translucent cards, but not the split layout): dashboards, reports, HR attendance / leave / payroll workflows, accounting vouchers & ledgers, production planning boards, nesting. A split layout is not the right fit for these; convert individually if wanted.

---

## 11. Round 5 - fixes after first use

* **Scrolling fixed:** Enquiries could not scroll (its page set `overflow-hidden` without a real height). Every page now scrolls in the main pane. `<main>` no longer uses `backdrop-filter`, which would also have trapped full-page forms and dialogs.
* **Lists are the default view** (table). List + details stays available from the toggle. Enquiries is a normal list again.
* **Appearance:** sun / moon icon in the app bar; colours and Light / Dark / System moved into the settings button (`AppearanceMenu.tsx`). Supersedes the accent picker in sections 9 and 10.
* The actions column is sticky, so it stays visible on 1366 px laptops.

---

## 12. Round 6 - list pages like the reference screen

* No background gradients: one flat page colour, solid panels (light and dark).
* All shared list pages use one frame (`src/components/list/ListFrame.tsx`): title + toolbar (search, Filter [F], Cards, List/Details, Columns, clear, export, print, add), sortable headers, sticky header, fixed pager (Page size, First, Prev, Page n of N, Next, Last).
* Filter and Cards are toggles. Summary cards and filter bars that a page draws above its list are moved under the same two buttons. Banners that contain tabs stay visible.
* First and last column are sticky in every table, including custom pages.

---

## 13. Round 7 - compact density

* KPI boxes are one small row (about 58 px instead of 130 px); dashboard greeting / date banner removed.
* Slimmer app bar, sidebar items, list toolbar, table rows and pager.
* Department quick shortcuts are small chips; large padded cards on older pages are reduced by CSS (see COMPACT DENSITY in globals.css).

---

## 14. Round 8 - single theme system (crmfe guide, adapted to Tailwind)

* One source: `src/lib/theme.ts` (4 themes: Light, Dark, Glass Light, Glass Dark; 7 accents) + the "THEME TOKENS" block at the end of `globals.css`. The old theme engine (ClientThemeProvider, ThemeSwitcher, theme-tokens) was removed.
* Ctrl/Cmd + Shift + L cycles themes. Glass themes have drifting corner orbs (off for reduced motion).
* Floating full-height sidebar with the app bar beside it; list header shows the breadcrumb.
* Every table: same font and size, accent header, accent-tinted sticky first / last columns.

---

## 15. Round 9 - type scale, icon actions, sidebar rail

* Type scale from uma-erp-font-sizes.xlsx (title 20, card numbers 24, section 15, body 14, detail 13, labels 12, phone inputs 16).
* Actions columns: icon buttons only (rule), compact width; edit accent, delete red; name in tooltip.
* List add button is a + icon. Collapsed sidebar shows one icon per module.
* Status is plain coloured text with a dot; sidebar count badges removed.
