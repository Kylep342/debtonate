# AI Guidelines

## Vision
 - The product vision is an intuitive, data-dense financial calculator that helps people understand what they can have with smart money choices coupled to the unstoppable power of time and good habits.

## Code Philosophy
 - The codebase is full of patterns. USE THEM
 - Small operations that are general, shareable, and composable are preferred whenever possible
    - We should refactor often; as we uncover a pattern, extend it as far as is sensible
 - Assume in our back and forth changes I give you are intentional and incorporate them. If you think I make a mistake, ask a clarifying question before changing my changes

## Development
 - All code should be linted and covered by unit tests conforming to the high test coverage standard: Statements (>80%), Branches (>65%), Functions (>75%), Lines (>80%).
 - In all future work, opportunistically look for ways to effectively continue increasing test coverage across components, views, applets, formlets, composables, and stores.
 - Follow the AFWAP principle (*As Far / Faithful / Full As Practicable*): prioritize testing real reactive state transitions, user interactions, event emissions, slot pass-throughs, and computed metrics over artificial or shallow mocking.
 - Everything Javascript is Typescript
 - Standard verification commands:
   - `./dev.sh`: Concurrent development runner that installs dependencies, launches the Vite dev server (which compiles Tailwind CSS 4 natively via `@tailwindcss/vite`), and runs the Vitest unit test suite with output piped to `logs/*.log`.
   - `npm run lint`: Single-pass pipeline that runs ESLint auto-fix followed by `vue-tsc --noEmit` type checking.
   - `npm run test:run`: Executes all Vitest unit tests non-interactively.
   - `npm run coverage`: Runs Vitest with full code coverage instrumentation.
   - `npm run build`: Compiles production assets and runs `postbuild` to generate static routing fallbacks for GitHub Pages (`dist/appreciate/index.html` and `dist/404.html`).
   - `git commit`: Git hooks automatically run `npm run lint` via Husky before opening the commit message editor.


## Discovered Guidelines
- **High-Coverage Standard & Opportunistic Expansion**: Maintain and continuously elevate the test coverage bar (baseline: Statements >82%, Branches >66%, Functions >76%, Lines >83%). In any feature, fix, or refactor, opportunistically identify zero-coverage or low-coverage components, views, formlets, composables, or store actions and add thorough unit tests.
- **AFWAP Testing Philosophy (*As Far / Faithful / Full As Practicable*)**: Write tests that exercise real component behavior, lifecycle hooks, viewport breakpoint switching (desktop vs mobile), template slot forwarding, and Pinia store actions with real mathematical state transitions. Stub only heavy external boundaries (e.g., D3 SVG canvases or native `<dialog>` APIs).
- **Unused Parameters & Code Cleanliness**: Omit unused callback parameters completely (e.g. `() => ...`) rather than keeping unused identifiers or underscore prefixes.
- **Global Formatting**: Always use `useGlobalOptionsStore` methods (`Money`, `Percent`, `Period`, `CurrencySymbol`) for currency and date formatting to ensure internationalization consistency across Debtonate and Appreciate.
- **Pinia Store Architecture**: Stores use the Setup syntax (`defineStore('name', () => { ... })`) with explicit TypeScript interfaces for State, Getters, and Actions. Domain logic in `src/apps/debtonate/stores/` and `src/apps/appreciate/stores/` is decomposed into focused, single-responsibility modules (`types.ts`, `converters.ts`, `schedules.ts`, `metrics.ts`, `analysis.ts`, `tables.ts`, `*Graphs.ts`, `persistence.ts`) plus shared helpers in `src/apps/shared/functions/storeHelpers.ts`, composed by thin `core.ts` orchestrators.
- **Chart Configurations**: All charts must strictly adhere to `GraphConfig<T>` with tree-shaken D3 scales (`d3-scale`, `d3-shape`, `d3-axis`, `d3-selection`) and reactive series generation.
- **Tailwind & DaisyUI Styling**: Styling uses Tailwind 4 (`@tailwindcss/vite`) + DaisyUI 5 with all 35 built-in themes selectable via `ThemePicker.vue` and `useTheme.ts` (defaulting to `retro` light / `synthwave` dark), responsive utility classes, and viewport composables.
- **Financial Glossary & Reference**: Financial definitions and calculation formulas live in `src/apps/shared/constants/glossary.ts` and are surfaced via the on-demand `<GlossaryModal>` controlled by `globalOptionsStore.isGlossaryActive`. This keeps primary calculation cards and tables clean and distraction-free.
- **No Emojis**: Do not use emojis anywhere in the codebase (UI templates, button labels, icons, notifications, fixtures, or tests). Use clean text, standard characters (e.g. `x`), or SVG icons.
- **Explicit Element IDs**: Interactive UI components, modal triggers, tabs, action buttons, and form inputs should define and bind dedicated, typed IDs from `src/apps/shared/constants/elementIds.ts` for clean, reliable DOM querying in tests and automation.
- **Plan Sharing & Exporting**: Plan states are shared client-side via compressed URL hashes (`#plan=cz:...` using native deflate Web Streams or UTF-8 base64url fallback) or backed up to JSON files. Amortization and distribution schedules export to RFC 4180-compliant CSV and JSON directly from data tables.
- **Multi-format UX**: The UI should be clear and functional on both desktop and mobile.
- **GitHub Pages Subpath Routing & Offline PWA**: Because GitHub Pages is a static host without server-side rewrite rules, direct navigation or refreshes to sub-routes (e.g. `/appreciate`) require matching directory index files. The `postbuild` script in `package.json` copies `dist/index.html` to `dist/appreciate/index.html` and `dist/404.html`, and runs `node scripts/generate-sw.mjs` to emit the precached offline service worker (`dist/sw.js`).
- **Financial Phase Semantics (Drawdown / SWR)**: Amortization and distribution tables must strictly differentiate between accumulation and decumulation phases: use "Contribution" for accumulation portfolios and "Withdrawal" for drawdown portfolios. Advanced retirement metrics (Safe Withdrawal Rate, Crossover Point, Drawdown Amortization) must be registered with definitions in `src/apps/shared/constants/glossary.ts`.
- **Isolated Component Testing & Store Injection**: Shared formlets and base components (`BaseEntityForm.vue`, `BudgetForm.vue`, `RefinancingForm.vue`) must guard store calls (`getCurrentInstance()?.appContext.config.globalProperties.$pinia`) or provide safe fallbacks so unit tests can mount them in isolation without triggering unhandled Pinia injection warnings.
- **BigInt Financial Precision**: All financial calculations, amortization schedules, and loan balances must utilize `bigint` arithmetic via `moneyfunx` rather than floating-point `number` operations. Formatting and conversion should only happen at display boundaries via `useGlobalOptionsStore`.