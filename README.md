# Activo


https://github.com/user-attachments/assets/c1a3316c-6251-4083-9f33-d554ef9719da


Lightweight, multi-tenant, offline-first inventory and invoicing PWA built for neighborhood shops, community co-ops, food pantries, and small local businesses.

## Features

- **Multi-tenant workspaces with row-level security:** Every Convex query and mutation verifies Clerk authentication and workspace membership (`owner`, `manager`, `member`) and asserts tenant ownership on referenced records.
- **Atomic FIFO inventory valuation:** All monetary values use integer minor units (cents). Stock In creates timestamped FIFO lots; Stock Out, negative adjustments, and issued invoices consume the oldest open lots first and record exact COGS in an immutable `stockMovements` ledger.
- **Items catalog and CSV workflows:** Instant search, category and stock-status filters, create/edit/archive dialogs, spreadsheet formula-neutralized CSV export, and validated CSV bulk import with row preview.
- **Client management and invoicing:** Saved or walk-in clients, sequential per-company invoice numbers (`INV-0001`), live stock availability validation, `paid` status tracking, safe `void` reversal restoring FIFO stock, and browser-native `@media print` thermal/A4 receipts.
- **High-signal dashboard:** FIFO inventory valuation, 30-day sales and FIFO gross margin, 7-day inline SVG sales vs. COGS chart, low-stock alerts with 1-click quick restock, recent activity feeds, and local JSON backup export.
- **Offline-first PWA:** Web App Manifest, Service Worker app-shell caching, IndexedDB read cache and idempotent offline mutation outbox (`clientMutationId`), live Online/Offline/Syncing status badge, EN/ES localization, and light/dark themes.

## Tech Stack

- **Frontend:** Next.js 16 (App Router), React 19, Tailwind CSS v4, `@ui-sdk/react` + `@ui-sdk/core`, Lucide icons
- **Backend & Auth:** Convex (`convex/schema.ts`, `convex/lib/rls.ts`) + Clerk (`@clerk/nextjs`)
- **Quality & Testing:** Strict TypeScript (`strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`), ESLint flat config, Vitest, Testing Library, GitHub Actions CI

## Local Setup

1. Install dependencies:

```bash
pnpm install
```

2. Copy `.env.example` to `.env.local` and configure your Clerk and Convex keys:

```bash
cp .env.example .env.local
```

Required variables for cloud sync and authentication:

```env
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=pk_test_...
CLERK_SECRET_KEY=sk_test_...
NEXT_PUBLIC_CLERK_SIGN_IN_URL=/sign-in
NEXT_PUBLIC_CLERK_SIGN_UP_URL=/sign-up
NEXT_PUBLIC_CONVEX_URL=https://your-deployment.convex.cloud
CLERK_JWT_ISSUER_DOMAIN=https://your-instance.clerk.accounts.dev
```

In your Clerk Dashboard, create a **JWT Template** using the **Convex** preset (audience `convex`), copy the Issuer URL, and set it on your Convex deployment:

```bash
pnpm exec convex env set CLERK_JWT_ISSUER_DOMAIN https://your-instance.clerk.accounts.dev
```

If `.env.local` keys are omitted locally, Activo runs cleanly in local browser storage mode so you can explore and test all workflows immediately.

3. Run the development servers:

```bash
pnpm dev
pnpm convex:dev
```

## Verification Commands

- `pnpm lint` - Run strict ESLint checks
- `pnpm check` - Run TypeScript typechecking (`tsc --noEmit`)
- `pnpm test` - Run Vitest unit and UI integration tests
- `pnpm build` - Build the production Next.js bundle

## Installing as a PWA

Open Activo in Chrome, Edge, or Safari on desktop or mobile and choose **Install App** (or **Add to Home Screen** on iOS). The Service Worker caches the application shell for fast startup on unreliable connections, and you can export a portable JSON backup of your workspace data anytime from the Dashboard.

## License

GNU General Public License v3.0. See [LICENSE](./LICENSE).
