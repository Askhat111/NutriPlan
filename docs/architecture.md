# NutriPlan architecture

## Layout

```
NutriPlan/
  docker-compose.yml        postgres + server + client (nginx)
  .env.example
  server/
    prisma/schema.prisma    User, Profile, Product, PantryItem, Recipe, RecipeIngredient,
                            MealPlan, PlanDay, PlanMeal, ShoppingItem, WeightLog, Favorite (+AiGeneration)
    prisma/data/            products.ts (~300), recipes.ts (~100)
    prisma/seed.ts
    src/
      app.ts, index.ts, config.ts, db.ts
      middleware/           auth (JWT), validate (Zod), rate limit, error handler
      lib/                  units, jwt, hash
      services/
        nutrition.ts        BMR / TDEE / targets per goal
        planner/            scoring.ts, generator.ts, pantry.ts, shopping.ts, types.ts
        ai/                 recipeAi.ts (Anthropic SDK, Zod validation, retry, fallback)
        openFoodFacts.ts
      routes/               auth, profile, products, pantry, recipes, plans, shopping,
                            progress, settings, engine (stateless guest endpoints)
      tests/                vitest
  client/
    src/
      api/                  http client + repo (server repo and guest localStorage repo)
      i18n/                 RU / EN dictionaries
      components/ pages/ hooks/ lib/
```

## Key decisions

- Planner is a pure service: input (recipes, pantry, targets, options) -> plan draft.
  Persistence is done by routes. The same pure functions power guest mode through the
  stateless `/api/engine/*` endpoints, so guests get identical results without an account.
- Recipe macros are stored per serving and always recomputed from the Product table.
- Ingredient amounts are stored in grams (canonical) plus a display amount/unit.
- Auth: short-lived access JWT (memory) + refresh JWT in an httpOnly cookie, `tokenVersion`
  on User allows server-side revocation on logout.
- AI recipes: Claude is asked for strict JSON, output is validated with Zod, products are
  matched to the Product table, macros recomputed, allergens/disliked rejected, retry once,
  then fallback to seeded recipes. Results cached by input hash; per-user daily limit.
- Guest mode: profile, pantry, plan, favorites, weights live in localStorage behind the same
  repository interface the logged-in UI uses.
