# Admin redesign Implementation Plan

> **For agentic workers:** executed natively in one session (superpowers:executing-plans). Steps use checkbox syntax.

**Goal:** a light, clear, password-protected `/admin` with correct sales, stock, forecast and reports.

**Architecture:** pure calculation modules in `src/lib/admin/*` (no React, no runtime `@/` imports, tested with `node --test`); new screens on top of them; legacy sections converted by a codemod (strings to `t()`, emoji removed, dark colours to tokens) without touching their logic. The login is checked on the server before any data is read.

**Tech Stack:** Next.js 15, React 19, Supabase, TypeScript. No new dependencies.

**Spec:** `docs/superpowers/specs/2026-12-23-admin-redesign-design.md`

## Global Constraints
- No emoji anywhere in the admin. Light colours only. Russian and Georgian for every string.
- Business days are Batumi time, UTC+4, no DST.
- Never write test data to the live database. PINs, keys and client data never go to logs or commits.
- `computeSalesForecast` keeps its signature; `isDishOnSale` and `isSoldInHalls` (from the parallel /kitchen session) keep their meaning.

## Review Focus
1. `SUPABASE_SERVICE_ROLE_KEY` missing or different on the hosting: closed with an explanation, never open.
2. A sale at 01:30 Batumi time belongs to that Batumi day, also when the server runs in UTC.
3. A new point or dish with no or little history: small honest forecast, no NaN, no crash.
4. A database write that fails: the user sees an error, the value is not shown as saved.
5. Previous period with zero sales: "no data to compare", not "+Infinity%".

## Tasks
- [ ] **1. Dates and demand** `src/lib/admin/time.ts`, `src/lib/admin/demand.ts`, `tests/admin-demand.test.mts`
  - `tbDayKey(v: string | Date): string`, `addDays(key, n): string`, `weekdayOf(key): number`, `daysBetween(a, b): number`
  - `type History = Record<string, Record<string, number>>` (day → product → units)
  - `expectedDemand(history, target): Record<string, number>`; `stockTarget(expected, criticalRatio): number`; `demandRange(expected): [number, number]`; `backtest(history, today, days): { sold, forecast, biasPct, dayErrorPct }`
  - Tests: today and later days never influence a forecast; weekday factor raises a strong weekday; empty history gives `{}`; a dish that stopped selling fades; backtest on real shape beats the old rule.
- [ ] **2. `computeSalesForecast` uses it** `src/lib/salesForecastHelper.ts`: `avgQuantity` = expected units, `recommendedQuantity` = `stockTarget`; preorders and on-sale filter unchanged.
- [ ] **3. Login** `src/lib/admin/session.ts`, `src/app/api/admin/{login,logout}/route.ts`, `src/app/admin/page.tsx`, `src/components/admin/AdminLogin.tsx`, `tests/admin-session.test.mts`
  - `createSession(secret, now): string`, `verifySession(token, secret, now): boolean`, `passwordMatches(input, expected): boolean`; 14-day httpOnly, SameSite=Strict cookie; 5 wrong tries per address lock for 15 minutes.
  - Tests: valid, expired, tampered, other secret, empty password never matches.
- [ ] **4. Reports and stock maths** `src/lib/admin/reports.ts`, `src/lib/admin/availability.ts`, `src/lib/admin/xlsx.ts`, tests for each
- [ ] **5. Shell, language, charts** `ui.tsx`, `charts.tsx`, `i18n.tsx`, `AdminSidebar`, `AdminHeader`, `admin.css`
- [ ] **6. Screens** Overview, Stock, Forecast, Reports
- [ ] **7. Site orders, clients, rations** `src/app/api/admin/orders/route.ts` and three screens
- [ ] **8. Legacy sections** codemod, translations, saving fixes (`await` every Supabase write, show failures)
- [ ] **9. Verification** unit tests, `tsc`, `next build`, numbers against an independent calculation, every screen in both languages, 375 px and 1440 px
