import cookieParser from "cookie-parser";
import cors from "cors";
import { join } from "node:path";
import express, { type Express } from "express";
import helmet from "helmet";
import { config } from "./config.js";
import { errorHandler, notFound } from "./middleware/errors.js";
import { globalLimiter } from "./middleware/rateLimit.js";
import { aiRouter } from "./routes/ai.js";
import { authRouter } from "./routes/auth.js";
import { engineRouter } from "./routes/engine.js";
import { pantryRouter } from "./routes/pantry.js";
import { plansRouter } from "./routes/plans.js";
import { productsRouter } from "./routes/products.js";
import { profileRouter } from "./routes/profile.js";
import { progressRouter } from "./routes/progress.js";
import { waterRouter } from "./routes/water.js";
import { recipesRouter } from "./routes/recipes.js";
import { settingsRouter } from "./routes/settings.js";
import { shoppingRouter } from "./routes/shopping.js";
import { withClientDate } from "./services/context.js";

export const createApp = (clientDist = process.env.CLIENT_DIST): Express => {
  const app = express();
  app.set("trust proxy", 1);
  app.use(helmet());
  app.use(cors({ origin: config.clientOrigins, credentials: true }));
  app.use(express.json({ limit: "2mb" }));
  app.use(cookieParser());
  app.use(withClientDate);
  app.use("/api", globalLimiter);

  app.get("/api/health", (_req, res) => {
    res.json({ status: "ok" });
  });

  app.use("/api/auth", authRouter);
  app.use("/api", profileRouter);
  app.use("/api/products", productsRouter);
  app.use("/api/pantry", pantryRouter);
  app.use("/api/recipes", recipesRouter);
  app.use("/api/ai", aiRouter);
  app.use("/api/plans", plansRouter);
  app.use("/api/shopping", shoppingRouter);
  app.use("/api/progress", progressRouter);
  app.use("/api/water", waterRouter);
  app.use("/api/settings", settingsRouter);
  app.use("/api/engine", engineRouter);

  if (clientDist) {
    app.use(express.static(clientDist));
    app.get(/^\/(?!api(\/|$)).*/, (_req, res) => {
      res.sendFile(join(clientDist, "index.html"));
    });
  }

  app.use(notFound);
  app.use(errorHandler);
  return app;
};
