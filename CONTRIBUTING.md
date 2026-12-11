# Contributing to AssetFlow

Thank you for your interest in contributing to **AssetFlow**! Whether you are fixing a bug, improving documentation, adding a new feature, or expanding test coverage, your help is welcome.

Please note that this project adheres to our [Code of Conduct](CODE_OF_CONDUCT.md). By participating, you are expected to uphold these standards.

## Getting Started

Looking for something to work on? Browse open issues tagged [`good first issue`](https://github.com/saardhakram/assetflow/issues?q=is%3Aissue+is%3Aopen+label%3A%22good+first+issue%22) or [`help wanted`](https://github.com/saardhakram/assetflow/issues?q=is%3Aissue+is%3Aopen+label%3A%22help+wanted%22). Comment on an issue before starting so maintainers know you are working on it and can share any relevant context.

## Local Development Setup

### Prerequisites

- **Node.js** 20 or higher and **npm**
- A **Supabase** project (free tier works fine) or local Supabase CLI setup
- A **Google Gemini API key** (only required if testing the `/api/ask` AI assistant)

### Installation

1. **Fork and clone the repository:**
   ```bash
   git clone https://github.com/<your-username>/assetflow.git
   cd assetflow
   git remote add upstream https://github.com/saardhakram/assetflow.git
   ```

2. **Install dependencies:**
   ```bash
   npm install
   ```

3. **Configure environment variables:**
   Copy `.env.example` to `.env.local` and fill in your credentials:
   ```bash
   cp .env.example .env.local
   ```
   ```env
   NEXT_PUBLIC_SUPABASE_URL=https://<your-project-ref>.supabase.co
   NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=<your-supabase-publishable-key>
   GEMINI_API_KEY=<your-gemini-api-key>
   GEMINI_MODEL=gemini-3.5-flash-lite
   ```

4. **Apply database migrations and seed data:**
   Run the SQL migrations in `supabase/migrations/` in chronological filename order against your Supabase PostgreSQL instance, followed by `supabase/seed.sql` to populate demo departments, locations, categories, users, assets, allocations, and maintenance tickets.

5. **Start the development server:**
   ```bash
   npm run dev
   ```
   Visit [http://localhost:3000](http://localhost:3000). You can sign in using any of the demo accounts listed in [README.md](README.md#demo-accounts) (password: `Demo@1234`).

## Branch Naming

Create a new branch from an up-to-date `main` branch using a descriptive prefix:

| Prefix | Use For | Example |
| :--- | :--- | :--- |
| `feat/` | New features or enhancements | `feat/csv-allocations-export` |
| `fix/` | Bug fixes | `fix/mobile-scan-camera-reset` |
| `docs/` | Documentation and README updates | `docs/add-api-examples` |
| `refactor/` | Code restructuring without behavior changes | `refactor/dashboard-queries` |
| `test/` | Adding or updating tests | `test/approvals-e2e-flow` |
| `chore/` | Tooling, dependencies, or CI updates | `chore/update-playwright` |

Keep branch names lowercase and kebab-cased.

## Code Style & Conventions

- **TypeScript:** Write strictly typed TypeScript (`tsconfig.json` strict mode). Avoid `any`; reuse database types from `src/types/database.ts` and shared helpers from `src/lib/`.
- **Linting:** Run `npm run lint` (ESLint with `next/core-web-vitals`) and fix all warnings/errors before opening a PR.
- **Formatting & Structure:**
  - Use 2-space indentation, single quotes in TypeScript/TSX, and semicolons to match existing files.
  - Follow Next.js 14 App Router patterns: fetch initial data in Server Components (`src/app/(app)/*/page.tsx`) and keep interactive state in colocated Client Components (`src/components/*`).
  - Use Tailwind CSS utility classes with `cn()` from `src/lib/utils.ts` and Radix UI primitives from `src/components/ui/`.
- **Database & Security:**
  - Every schema change must be added as a new timestamped SQL file in `supabase/migrations/` rather than editing historical migrations.
  - Preserve Row-Level Security (RLS) across all four roles (`admin`, `manager`, `technician`, `employee`) and keep `audit_log` append-only.
- **Commit Messages:** Prefer clear, imperative commit messages (Conventional Commits style such as `feat: add CSV export to allocations`, `fix: handle expired warranty badge`).

## Running Automated Tests (`npm run test:e2e`)

AssetFlow includes an 8-test Playwright end-to-end suite in `tests/assetflow.spec.ts` covering role-based login, route access guards, asset creation and persistence, assignment and employee acknowledgement, issue reporting, technician triage, ML failure-risk rendering, and the AI assistant.

1. **Install the Chromium browser binary (first time only):**
   ```bash
   npx playwright install chromium
   ```

2. **Run the E2E suite against your local server:**
   In one terminal, start the app (`npm run dev` or `npm run build && npm run start`). In a second terminal, run:
   ```bash
   PLAYWRIGHT_BASE_URL=http://localhost:3000 npm run test:e2e
   ```
   On Windows PowerShell:
   ```powershell
   $env:PLAYWRIGHT_BASE_URL="http://localhost:3000"; npm run test:e2e
   ```
   If `PLAYWRIGHT_BASE_URL` is omitted, Playwright runs against the default deployment URL configured in `playwright.config.ts`.

3. **View the HTML test report:**
   ```bash
   npx playwright show-report
   ```

> **Note on E2E cleanup:** The suite creates temporary `E2E-*` records and automatically removes them in `test.afterAll` via the `cleanup_e2e_data` Supabase RPC using the credentials in `.env.local`.

## Pull Request Process

1. **Sync with `main`:** Rebase or merge the latest `upstream/main` into your branch to avoid conflicts.
2. **Verify locally:** Ensure all checks pass before pushing:
   ```bash
   npm run lint
   npm run build
   PLAYWRIGHT_BASE_URL=http://localhost:3000 npm run test:e2e
   ```
3. **Open a Pull Request:**
   - Fill out `.github/PULL_REQUEST_TEMPLATE.md` completely.
   - Reference the related issue (e.g., `Closes #12`) so it links automatically.
   - Include before/after screenshots or a short recording for any UI changes.
   - Keep PRs focused on a single concern so reviews stay fast and thorough.
4. **Respond to Review Feedback:** Address reviewer comments with follow-up commits. Once approved and verified, a maintainer will squash-and-merge your PR into `main`.

Thank you for helping make AssetFlow better!
