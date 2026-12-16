# Debtonate

![Deploy](https://github.com/Kylep342/debtonate/actions/workflows/deploy.yml/badge.svg)
![Tests](https://github.com/Kylep342/debtonate/actions/workflows/tests.yml/badge.svg)

Debtonate & Appreciate are visual, data-dense, client-side financial calculators for modeling debt elimination, refinancing, career investing, and retirement drawdown—built around exact `bigint` amortization math and interactive charts.

## Apps & Capabilities

- **Debtonate (Debt Payoff & Refinancing)**
  - Avalanche and snowball multi-loan repayment modeling across multiple monthly budgets, with payment rounding and payoff-rollover controls.
  - Refinancing scenario comparison against current loan terms (balances, cumulative interest, real payment value, and comparative analysis tables).
- **Appreciate (Career Investing & Retirement Drawdown)**
  - Multi-account investment accumulation with annual contribution limits, inflation-indexed limits/contributions, escape velocity (returns vs. deposits), crossover point, and 4% SWR passive income projections.
  - Retirement drawdown modeling with tax rates, Safe Withdrawal Rate (SWR) tiering, steady-state monthly withdrawal calculation, and Bull/Base/Bear (`+2%` / `0%` / `-2%`) longevity envelopes.
- **Cross-App Experience**
  - **Time-Travel Period Explorer**: Slide across any period on the timeline to sync a live chart cursor, milestone stat ribbon, and period-anchored metrics/donuts on every loan, instrument, and budget card.
  - **Interactive Charts & Tables**: Pinned graph hover tooltips across graph/entity switches, comparative analysis tables, full amortization/distribution tables with RFC 4180 CSV/JSON exports, and responsive desktop/mobile layouts.
  - **Constant-Year Money (CYM) Inflation Lens**: Toggle inflation adjustment across charts, cards, amortization tables, and hover tooltips with parenthetical nominal comparisons.
  - **One-Click Starter Scenarios**: Instant locale-aware demo portfolios on empty states with snapshot history and one-click undo.
  - **Local-First & Offline PWA**: Zero backend—auto-save to `localStorage`, compressed URL hash plan sharing (`#plan=...`), JSON backup/restore, printable executive PDF reports (`@media print`), and offline service worker support.
  - **Internationalization & Themes**: Multi-currency/locale formatting, custom timeline start date (`baseDate`), built-in financial glossary, and 35 DaisyUI themes.

## Running Locally

Requires Node.js and npm.

From the project root:

```bash
./dev.sh
```

View the app in your browser at `http://localhost:5173`.

- If the link above does not work, port `5173` may already be in use—check `logs/*.log` to see where Vite serves the app.

### Common Commands

```bash
npm run dev          # Start Vite dev server
npm run lint         # ESLint (--fix) + vue-tsc type check
npm run lint:check   # Non-mutating ESLint + vue-tsc type check
npm run test:run     # Run Vitest unit test suite non-interactively
npm run coverage     # Run Vitest with full V8 coverage report
npm run build        # Production build + GitHub Pages route fallbacks + PWA service worker
```

## Architecture

- **Framework & Tooling**: Vue 3.5, Pinia 3, Vue Router 4, TypeScript 6, Vite 8, ESLint 9, Vitest 4.
- **Styling & Charts**: Tailwind CSS 4 (`@tailwindcss/vite`), DaisyUI 5, and tree-shaken D3 primitives (`d3-scale`, `d3-shape`, `d3-axis`, `d3-selection`).
- **Financial Engine**: [`moneyfunx`](https://www.npmjs.com/package/moneyfunx) `bigint` arithmetic throughout schedule computation, converting to display strings only at UI boundaries via `useGlobalOptionsStore`.
- **Modular Pinia Stores**: Both `src/apps/debtonate/stores/` and `src/apps/appreciate/stores/` decompose domain logic into focused slices (`types`, `converters`, `schedules`, `metrics`, `analysis`, `tables`, `*Graphs`, `persistence`) composed by thin `core.ts` store orchestrators.

## Next Up

1. **Post-Debt Handoff (Debtonate -> Appreciate)**
   - One-click handoff action on a Debtonate budget or payoff summary to launch `/appreciate` pre-seeded with the freed-up monthly debt payment as a contribution budget and the projected debt-free date as `baseDate`.
   - Preserves user locale, currency, and inflation settings across the transition without overwriting existing Appreciate accounts unless confirmed.
2. **Lump Sums & Scheduled Budget Changes**
   - Expose `moneyfunx`'s `PaymentScheduleInput` streams for one-time windfalls (bonuses, tax refunds, asset sales) and scheduled monthly step changes (`+$X/mo` starting at period or date *N*).
   - Support event editing in `BudgetForm.vue`, full `localStorage` / URL-hash / JSON backup compatibility, CYM inflation alignment, and BigInt schedule accuracy across both Debtonate and Appreciate.
3. **Debt vs. Invest Comparison**
   - Cross-app comparative model and visualization pitting extra monthly cashflow toward accelerated debt payoff (guaranteed return equal to loan APR) against investing at an expected market return.
   - Account for inflation (CYM), retirement tax rate, and post-payoff reinvestment of freed-up minimum payments for an apples-to-apples net worth comparison.
