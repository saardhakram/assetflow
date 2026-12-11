# AssetFlow

[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)
[![Next.js](https://img.shields.io/badge/Next.js-14-black)](https://nextjs.org/)
[![Supabase](https://img.shields.io/badge/Supabase-PostgreSQL%20%2B%20RLS-3ECF8E)](https://supabase.com/)
[![Playwright E2E](https://img.shields.io/badge/Playwright-8%20E2E%20tests-45ba4b)](tests/assetflow.spec.ts)

**AssetFlow** is an open-source, full-stack IT Asset Management (ITAM) and operations platform built with Next.js, Supabase, scikit-learn (embedded in PostgreSQL), and Google Gemini AI. It replaces error-prone spreadsheets with real-time hardware inventory tracking, employee custody workflows, QR-based issue reporting, predictive 90-day failure risk scoring, and natural-language analytics.

**Live Demo:** [https://assetflow-eta-eight.vercel.app](https://assetflow-eta-eight.vercel.app)

---

## Demo Video

Watch the 3-minute walkthrough covering all four user roles, QR scanning, live technician triage, ML failure-risk predictions, and natural-language AI queries:

- **Video:** [docs/assetflow-demo.mp4](docs/assetflow-demo.mp4)
- **Subtitles:** [docs/assetflow-demo.srt](docs/assetflow-demo.srt)

---

## Screenshots

### Landing Page
![AssetFlow Landing Page](docs/screenshots/landing.png)

### Admin Dashboard
![AssetFlow Admin Dashboard](docs/screenshots/dashboard.png)

### Asset Detail with ML Failure Risk Card
![AssetFlow Asset Detail with Failure Risk Card](docs/screenshots/asset-detail-risk.png)

### Mobile QR Asset Scanner
<p align="center">
  <img src="docs/screenshots/mobile-scan.png" alt="AssetFlow Mobile QR Scan" width="320" />
</p>

---

## Features

- **Role-Based Dashboards & Access Control:** Tailored workspaces and PostgreSQL Row-Level Security (RLS) policies for `admin`, `manager`, `technician`, and `employee` roles.
- **Asset Register & Lifecycle Tracking:** Browse, filter, create, edit, and bulk CSV-import assets with serial numbers, warranty expiry alerts, straight-line depreciation (`assets_with_value`), and an append-only audit trail.
- **Allocations, Digital Handover & Transfers:** Assign available hardware to employees, capture digital receipt acknowledgements on `/portal`, transfer assets between staff, or check them back into stock via transactional Postgres RPCs.
- **Maintenance Kanban & Scheduling:** Manage repair tickets across workflow stages, attach issue photos, log estimated vs. actual repair spend, and track recurring maintenance schedules.
- **Mobile QR Scanning (`/scan`) & Printable Labels:** Scan printed QR tags with any phone camera (`html5-qrcode`)—no native app required—to inspect custody, history, or report a problem in one tap; generate printable QR label sheets (`qrcode.react`).
- **Predictive ML Failure Risk:** Live 90-day repair probability score (`High` / `Medium` / `Low`) with top human-readable risk drivers shown on asset detail pages, dashboard alerts, and analytics charts.
- **Employee Portal & Department Approvals:** Employees view assigned gear, acknowledge deliveries, request new equipment, and report issues; managers approve or reject requests scoped to their own department.
- **Analytics & AI Assistant (`/api/ask`):** Interactive Recharts visualizations plus a Gemini-powered natural-language SQL assistant (`run_readonly_ai_query`) for instant answers about warranties, holdings, and maintenance spend.

---

## ML Model Summary

AssetFlow includes an embedded machine learning model that predicts the probability that an active asset will require a repair within the **next 90 days**:

- **Algorithm:** Logistic Regression (`scikit-learn`), with trained standardized weights deployed directly inside PostgreSQL (`public.asset_risk_scores` view in [20261211000010_ml_asset_risk_scores.sql](supabase/migrations/20261211000010_ml_asset_risk_scores.sql)) so predictions compute live with zero external ML inference latency and full RLS enforcement.
- **Performance:** Trained on 3,750 asset histories and evaluated on a 1,250-asset holdout test set — **ROC-AUC 0.85** (`0.849`) and **82.3% accuracy**.
- **Features:** Asset age ratio (`age / useful_life_months`), log total past repairs, repairs in the last 6 months, months since last repair, warranty expiration flag, physical condition score, number of employee handovers, and hardware category (`LAP`, `MOB`, `AUD`, `MON`, `NET`, `FUR`).
- **Explainability:** Each prediction surfaces a percentage score, risk tier (`low < 30%`, `medium 30–54%`, `high >= 55%`), and the **top 3 contributing risk drivers** (for example: *"4 past repairs"*, *"Repaired in the last month"*, *"Laptops fail more often"*).

---

## Tech Stack

- **Framework:** Next.js 14 (App Router), React 18, TypeScript
- **Styling & UI:** Tailwind CSS, Radix UI primitives, Lucide icons, Recharts
- **Backend & Database:** Supabase (PostgreSQL, Auth, Row-Level Security, Storage, Realtime, RPCs)
- **ML Inference:** Logistic Regression weights evaluated live in PostgreSQL (`asset_risk_scores` view)
- **QR & Scanning:** `html5-qrcode`, `qrcode.react`
- **AI Assistant:** Google Gemini (`gemini-3.5-flash-lite`)
- **Testing:** Playwright (`@playwright/test`)
- **Deployment:** Vercel

---

## Setup Steps

1. **Clone the repository and install dependencies:**
   ```bash
   git clone https://github.com/saardhakram/assetflow.git
   cd assetflow
   npm install
   ```

2. **Configure environment variables:**
   Copy `.env.example` to `.env.local` and fill in your credentials:
   ```bash
   cp .env.example .env.local
   ```
   Required variables:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
   - `GEMINI_API_KEY`
   - `GEMINI_MODEL=gemini-3.5-flash-lite`

3. **Set up the Supabase database:**
   Apply all SQL migrations in `supabase/migrations/` in chronological order, then run `supabase/seed.sql` to populate demo departments, locations, categories, users, assets, allocations, and maintenance tickets.

4. **Run the development server:**
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000) in your browser.

---

## Demo Accounts

All demo accounts use the password **`Demo@1234`**:

| Role | Name | Email | Home Route |
| :--- | :--- | :--- | :--- |
| **Admin** | Ananya Rao | `admin@demo.com` | `/dashboard` |
| **Manager** | Rohan Sharma | `manager@demo.com` | `/dashboard` |
| **Technician** | Vikram Nair | `tech@demo.com` | `/maintenance` |
| **Employee** | Priya Sharma | `priya@demo.com` | `/portal` |

---

## Test Summary

AssetFlow has been verified with both comprehensive manual QA and automated end-to-end tests:

- **123 manual test cases** covering authentication, role-based access control & Supabase RLS policies, asset CRUD & CSV import, allocations/transfers/acknowledgements, maintenance Kanban & photo uploads, QR scanning, approvals, analytics, ML risk scores, and AI queries.
- **8 automated Playwright E2E tests** ([tests/assetflow.spec.ts](tests/assetflow.spec.ts)) covering:
  1. Login and role-specific sidebar navigation for all 4 demo roles
  2. Route protection blocking employees from `/maintenance` and `/settings`
  3. Admin asset creation and persistence across reloads
  4. Admin-to-employee asset assignment and receipt acknowledgement
  5. Employee issue reporting from `/portal`
  6. Technician ticket visibility and self-assignment (`Assign to me`)
  7. ML **Failure risk** card visibility and probability score on asset detail
  8. Gemini AI assistant answering a dashboard suggestion chip

Run the automated E2E suite locally:
```bash
npx playwright install chromium
PLAYWRIGHT_BASE_URL=http://localhost:3000 npm run test:e2e
```

---

## How to Contribute

Contributions of all sizes are welcome! Check out our open issues labelled [`good first issue`](https://github.com/saardhakram/assetflow/issues?q=is%3Aissue+is%3Aopen+label%3A%22good+first+issue%22) or [`help wanted`](https://github.com/saardhakram/assetflow/issues?q=is%3Aissue+is%3Aopen+label%3A%22help+wanted%22) — including roadmap items like dark mode, email alerts, CSV export of allocations, offline PWA mode, and software licence tracking.

1. Read [CONTRIBUTING.md](CONTRIBUTING.md) for setup instructions, branch naming conventions, code style, and PR guidelines.
2. Follow our [Code of Conduct](CODE_OF_CONDUCT.md) in all community interactions.
3. Fork the repository, create a feature branch (`feat/your-feature`), run `npm run lint`, `npm run build`, and `npm run test:e2e`, and open a Pull Request using our PR template.

---

## License

This project is licensed under the [MIT License](LICENSE).

---

## Photo Credits

Category and hero photographs are stored locally as optimized WebP assets in `public/images/` and are used under the Unsplash and Pexels free-use licenses:

- **Laptops & Workstations** (`public/images/categories/laptop.webp`): Photo by [Philipp Katzenberger](https://unsplash.com/@philippkatzenberger) on [Unsplash](https://unsplash.com)
- **Monitors & Displays** (`public/images/categories/monitor.webp`): Photo from [Unsplash](https://unsplash.com) (`photo-1593710876123-b497c553f7b0`)
- **Mobile Devices** (`public/images/categories/smartphone.webp`): Photo by [Austin Distel](https://unsplash.com/@austindistel) on [Unsplash](https://unsplash.com)
- **Networking Equipment** (`public/images/categories/network-switch.webp`): Photo by [Yuriy Vertikov](https://unsplash.com/@noa69) on [Unsplash](https://unsplash.com)
- **Office Furniture** (`public/images/categories/office-chair.webp`): Photo #31726674 on [Pexels](https://www.pexels.com/photo/modern-home-office-with-ergonomic-chair-31726674/)
- **Audio & Peripherals** (`public/images/categories/headset.webp`): Photo by [C D-X](https://unsplash.com/@cdx2) on [Unsplash](https://unsplash.com)
- **Hero & Login Workspace** (`public/images/hero-workspace.webp`): Photo from [Unsplash](https://unsplash.com) (`photo-1497366216548-37526070297c`)
