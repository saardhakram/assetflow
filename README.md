# AssetFlow

AssetFlow is a full-stack IT Asset Management (ITAM) and operations platform built with Next.js, Supabase, and Gemini AI. It helps organizations track hardware inventory, manage employee allocations, coordinate maintenance workflows, scan asset QR codes, and query fleet data in natural language.

**Live URL:** https://assetflow-eta-eight.vercel.app

## Features

- **Role-Based Dashboards & Access Control:** Tailored views and Supabase Row-Level Security (RLS) for `admin`, `manager`, `technician`, and `employee` roles.
- **Asset Register & Lifecycle Tracking:** Browse, filter, create, edit, and import (CSV) assets with serial numbers, warranty expiry tracking, and straight-line depreciation calculations.
- **Allocations, Check-In & Transfers:** Assign available assets to employees, track active allocations and acknowledgements, transfer between employees, or return to stock via Postgres RPCs.
- **Maintenance Kanban & Scheduling:** Track repair tickets across workflow stages, attach issue photos, log repair spend, and manage recurring maintenance schedules.
- **QR Code Scanning (`/scan`) & Printable Labels:** Scan asset QR tags with a device camera (`html5-qrcode`) or look up by asset tag to view status, history, and perform quick actions; generate printable QR label sheets (`qrcode.react`).
- **Employee Portal & Approvals:** Employees can view their assigned hardware, request new assets, and report issues; managers and admins can review and approve requests.
- **Analytics & AI Assistant (`/api/ask`):** Interactive Recharts visualizations and a Gemini-powered natural-language SQL assistant (`run_readonly_ai_query`) for instant answers about inventory, warranties, and maintenance spend.

## Tech Stack

- **Framework:** Next.js 14 (App Router), React 18, TypeScript
- **Styling & UI:** Tailwind CSS, Radix UI primitives, Lucide icons, Recharts
- **Backend & Database:** Supabase (PostgreSQL, Auth, Row-Level Security, Storage, RPCs)
- **QR & Scanning:** `html5-qrcode`, `qrcode.react`
- **AI:** Google Gemini (`gemini-3.5-flash-lite`)
- **Deployment:** Vercel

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
   Apply all migrations in `supabase/migrations/` in order, then run `supabase/seed.sql` to populate demo departments, locations, categories, users, assets, allocations, and tickets.

4. **Run the development server:**
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000) in your browser.

## Demo Accounts

All demo accounts use the password **`Demo@1234`**:

| Role | Name | Email | Home Route |
| :--- | :--- | :--- | :--- |
| **Admin** | Ananya Rao | `admin@demo.com` | `/dashboard` |
| **Manager** | Rohan Sharma | `manager@demo.com` | `/dashboard` |
| **Technician** | Vikram Nair | `tech@demo.com` | `/maintenance` |
| **Employee** | Priya Sharma | `priya@demo.com` | `/portal` |

## Photo Credits

Category and hero photographs are stored locally as optimized WebP assets in `public/images/` and are used under the Unsplash and Pexels free-use licenses:

- **Laptops & Workstations** (`public/images/categories/laptop.webp`): Photo by [Philipp Katzenberger](https://unsplash.com/@philippkatzenberger) on [Unsplash](https://unsplash.com)
- **Monitors & Displays** (`public/images/categories/monitor.webp`): Photo from [Unsplash](https://unsplash.com) (`photo-1593710876123-b497c553f7b0`)
- **Mobile Devices** (`public/images/categories/smartphone.webp`): Photo by [Austin Distel](https://unsplash.com/@austindistel) on [Unsplash](https://unsplash.com)
- **Networking Equipment** (`public/images/categories/network-switch.webp`): Photo by [Yuriy Vertikov](https://unsplash.com/@noa69) on [Unsplash](https://unsplash.com)
- **Office Furniture** (`public/images/categories/office-chair.webp`): Photo #31726674 on [Pexels](https://www.pexels.com/photo/modern-home-office-with-ergonomic-chair-31726674/)
- **Audio & Peripherals** (`public/images/categories/headset.webp`): Photo by [C D-X](https://unsplash.com/@cdx2) on [Unsplash](https://unsplash.com)
- **Hero & Login Workspace** (`public/images/hero-workspace.webp`): Photo from [Unsplash](https://unsplash.com) (`photo-1497366216548-37526070297c`)
