# NutriPlan 🥗

**Live demo:** https://nutriplan-4g25.onrender.com (free hosting: the first load after a pause can take about a minute)

Meal plans for different goals, built from the products you already have at home.

> **Not medical advice.** NutriPlan gives general nutrition information. Consult a doctor or registered dietitian before changing your diet.

## Screenshots

| Landing | Dashboard |
| --- | --- |
| ![Landing](docs/screenshots/landing.png) | ![Dashboard](docs/screenshots/dashboard.png) |
| **Meal plan** | **Recipe** |
| ![Meal plan](docs/screenshots/plan.png) | ![Recipe](docs/screenshots/recipe.png) |

<img src="docs/screenshots/mobile.png" alt="Mobile layout" width="260">

## Features

- Auth (JWT access token + httpOnly refresh cookie), protected routes, **guest mode** (data in localStorage, migrated to the account on sign-up)
- Profile with Mifflin-St Jeor BMR/TDEE and per-goal calorie/macro targets
- Pantry: autocomplete over ~370 products, g/ml/pcs, expiry dates, "always have" staples, quick-start presets, barcode lookup by number or with the camera (Open Food Facts)
- Plan generator (pure, unit-tested service): uses the pantry, prioritises expiring items, fits daily kcal within ±5%, avoids repeats, reports match % and missing items
- Plan view: week calendar, swap meal, regenerate day, lock meals, mark eaten, daily and weekly macro charts
- Shopping list grouped by category, check-off, mark as bought (adds to pantry), copy text, print / PDF
- Recipes: ~100 seeded recipes, filters, favorites, "cook from what I have", servings scaler, step-by-step cooking mode, cooking deducts from the pantry
- AI recipes (Claude): `POST /api/recipes/generate`, strict JSON + Zod validation, retry once, fallback to seeded recipes, macros recomputed server-side, allergens and dislikes rejected, cached by input hash, 20/day per user
- Progress: weight log and chart, plan adherence, streak
- Water tracker on the dashboard with a goal based on body weight
- Rough cost estimates (tenge) for the plan, the shopping list and each recipe
- Settings: metric/imperial, EN/RU/KK, light/dark/system theme, JSON export/import, delete account
- Landing page with an interactive demo (no login)
- Cooking-mode timers read from the recipe steps
- Meal plan export to a calendar file (.ics) and print / PDF
- Installable as an app (web manifest and service worker)

## Stack

React 18 + TypeScript + Vite, Tailwind, React Router, TanStack Query, React Hook Form + Zod, Recharts · Node + Express + TypeScript, PostgreSQL + Prisma, Zod, JWT, bcrypt, helmet, CORS, rate limiting · Vitest.

## Quick start (Docker)

```bash
cp .env.example .env
docker compose up --build
```

- App: http://localhost:8080
- API: http://localhost:4000/api/health

The server container applies the schema (`prisma db push`) and runs the idempotent seed on start. Postgres is exposed on host port **5433**.

## Local development

```bash
docker compose up -d db
cp .env.example .env
cp .env server/.env

cd server
npm install
npx prisma db push
npm run seed
npm run dev

cd ../client
npm install
npm run dev
```

Open http://localhost:5173 (Vite proxies `/api` to port 4000).

## Environment variables

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | PostgreSQL connection string |
| `PORT`, `CLIENT_ORIGIN` | API port and allowed CORS origin |
| `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET` | Change these in production |
| `ACCESS_TOKEN_TTL`, `REFRESH_TOKEN_TTL_DAYS` | Token lifetimes |
| `COOKIE_SECURE` | `true` behind HTTPS |
| `ANTHROPIC_API_KEY` | Optional. Without it AI requests fall back to seeded recipes |
| `ANTHROPIC_MODEL` | Defaults to `claude-sonnet-5-5` |
| `AI_DAILY_LIMIT` | AI generations per user per 24h (default 20) |

The API key is only ever read on the server.

## Tests and checks

```bash
cd server && npm test && npm run typecheck
cd client && npm test && npm run build
cd e2e && npm install && npm test
```

The end-to-end tests need the database running and seeded, and a built client. To use an installed Edge instead of downloading Chromium, set `PW_CHANNEL=msedge`. GitHub Actions runs all checks and builds the Docker image on every push to `main`.

## Deployment

See [docs/deploy.md](docs/deploy.md).

Server tests cover nutrition maths, the planner (scoring, expiring-first, kcal fit, repeats, locks), the AI pipeline with a mocked client, adherence, seed data integrity and the HTTP API.

## Architecture

See [docs/architecture.md](docs/architecture.md). Key points:

- `server/src/services/planner/` is pure and has no DB access. DB routes and the stateless guest endpoints (`/api/engine/*`) share it.
- Scoring: pantry coverage ×40, expiring ×25, macro fit ×35, goal tag ×15, minus a repeat penalty, plus a little jitter. Servings are scaled per day to land within the kcal target.
- The client talks to a `Repo` interface with two implementations: `serverRepo` and `guestRepo`.

## Known limitations

- Seeded recipe steps are translated into Russian and Kazakh; AI and user recipes keep the language they were written in. Product names and recipe titles are Russian or English.
- Fiber, sugar and salt are estimates from typical values per product.
- The catalogue holds ~370 products (slightly more than the ~300 requested).
- Without `ANTHROPIC_API_KEY` the "AI" buttons return the closest seeded recipe and say so.

## Seeding

`npm run seed` (in `server/`) upserts all products and recipes and is safe to run repeatedly.
