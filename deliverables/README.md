# DropRadar — Price Intelligence & Drop Alert Platform

DropRadar compares live prices across major Indian online retailers (Amazon.in, Flipkart, Myntra, Ajio, Croma, Reliance Digital, Nykaa, Tata CLiQ), tracks 90+ days of price history with Indian sale-event annotations, computes a transparent Buy Verdict, and detects inflated pre-sale MRPs.

## Architecture Overview

- **Frontend**: React 19, Vite, TypeScript, Tailwind CSS v4, Motion (Framer Motion), Recharts, TanStack Query, React Router, Vite PWA
- **Backend**: Node.js + Express (TypeScript), Firebase Admin + JWT Auth, Zod validation
- **Database**: PostgreSQL (Cloud SQL + Drizzle ORM in live runtime; Prisma schema deliverable in `deliverables/prisma/schema.prisma`)
- **Queue / Worker**: BullMQ + Redis 6-hour snapshot scheduler (`deliverables/apps/api/worker.ts`)

## Local Setup (Docker + Self-Hosted)

1. Start PostgreSQL & Redis:
   ```bash
   docker compose -f deliverables/docker-compose.yml up -d
   ```
2. Copy `.env.example` to `.env` and configure your keys.
3. Install dependencies and start the full-stack server:
   ```bash
   npm install
   npm run dev
   ```
4. Open `http://localhost:3000`.

## Buy Verdict & Fake Discount Logic

- **Buy Verdict Engine (`src/shared/verdict.ts`)**: Compares `currentBestInr` against the 90-day historical mean (`avg90dInr`) and all-time low (`lowestEverInr`):
  - **Great Deal**: Within 3% of all-time low or ≥ 12% below 90-day average.
  - **Fair Price**: Within ±4% of 90-day average and in the lower half of the 90-day range.
  - **Wait**: 5–14% above 90-day average.
  - **Overpriced**: > 14% above 90-day average.
- **Fake Discount Detector**: Checks whether `claimedMrpInr` spiked ≥ 15% right before a sale window while the sale price stays near the 90-day average, flagging inflated strike-through prices on the Trust Meter.

## API Routes (Phase 1)

| Method | Path | Description |
| --- | --- | --- |
| `POST` | `/api/auth/register` | Email/password registration (`scrypt` + JWT) |
| `POST` | `/api/auth/login` | Email/password login |
| `POST` | `/api/auth/sync` | Sync Firebase Google Sign-In user into PostgreSQL |
| `GET` | `/api/auth/me` | Fetch authenticated profile & savings stats |
| `PATCH` | `/api/profile` | Update theme preference & alert channel settings |
| `GET` | `/api/home` | Bento deals, lowest-ever picks, category counts, store adapters |
| `GET` | `/api/search` | Smart URL parser + cross-store product matcher |
| `GET` | `/api/products/:slug` | Full product detail, store offers, price snapshots, verdict, trust meter |
| `GET/POST/PATCH/DELETE` | `/api/alerts` | Create, pause, edit, or remove price-drop alerts |
| `GET/POST` | `/api/wishlist` | Save or remove products in personal watchlist |

## Deploying to Vercel + Railway / Render

1. Deploy the Express API + PostgreSQL + Redis on **Railway** or **Render** (`npm run build && npm run start`).
2. Optionally deploy the static Vite frontend (`dist/`) to **Vercel** with an API rewrite pointing `/api/*` to your Railway/Render backend URL.
