import bcrypt from "bcryptjs";
import { Router, type Response } from "express";
import { z } from "zod";
import { config } from "../config.js";
import { prisma } from "../db.js";
import { asyncHandler, HttpError, requireUser } from "../lib/http.js";
import { signAccess, signRefresh, verifyRefresh } from "../lib/jwt.js";
import { requireAuth } from "../middleware/auth.js";
import { authLimiter } from "../middleware/rateLimit.js";

const COOKIE = "refresh_token";

const credentials = z.object({
  email: z.string().trim().toLowerCase().email().max(200),
  password: z.string().min(8).max(100),
});

const setRefreshCookie = (res: Response, userId: string, version: number): void => {
  res.cookie(COOKIE, signRefresh(userId, version), {
    httpOnly: true,
    sameSite: "lax",
    secure: config.cookieSecure,
    path: "/api/auth",
    maxAge: config.refreshTtlDays * 24 * 60 * 60 * 1000,
  });
};

const publicUser = async (id: string) => {
  const u = await prisma.user.findUniqueOrThrow({ where: { id }, include: { profile: { select: { id: true } } } });
  return { id: u.id, email: u.email, units: u.units, language: u.language, hasProfile: Boolean(u.profile) };
};

export const authRouter = Router();

authRouter.post(
  "/register",
  authLimiter,
  asyncHandler(async (req, res) => {
    const { email, password } = credentials.parse(req.body);
    const exists = await prisma.user.findUnique({ where: { email } });
    if (exists) throw new HttpError(409, "Email already registered", "email_taken");
    const passwordHash = await bcrypt.hash(password, 10);
    const user = await prisma.user.create({ data: { email, passwordHash } });
    setRefreshCookie(res, user.id, user.tokenVersion);
    res.status(201).json({ accessToken: signAccess(user.id), user: await publicUser(user.id) });
  }),
);

authRouter.post(
  "/login",
  authLimiter,
  asyncHandler(async (req, res) => {
    const { email, password } = credentials.parse(req.body);
    const user = await prisma.user.findUnique({ where: { email } });
    const ok = user ? await bcrypt.compare(password, user.passwordHash) : false;
    if (!user || !ok) throw new HttpError(401, "Invalid email or password", "invalid_credentials");
    setRefreshCookie(res, user.id, user.tokenVersion);
    res.json({ accessToken: signAccess(user.id), user: await publicUser(user.id) });
  }),
);

authRouter.post(
  "/refresh",
  asyncHandler(async (req, res) => {
    const token = req.cookies?.[COOKIE] as string | undefined;
    if (!token) throw new HttpError(401, "No refresh token", "no_refresh");
    let payload;
    try {
      payload = verifyRefresh(token);
    } catch {
      throw new HttpError(401, "Invalid refresh token", "invalid_refresh");
    }
    const user = await prisma.user.findUnique({ where: { id: payload.sub } });
    if (!user || user.tokenVersion !== payload.v) throw new HttpError(401, "Session revoked", "invalid_refresh");
    setRefreshCookie(res, user.id, user.tokenVersion);
    res.json({ accessToken: signAccess(user.id), user: await publicUser(user.id) });
  }),
);

authRouter.post(
  "/logout",
  asyncHandler(async (req, res) => {
    const token = req.cookies?.[COOKIE] as string | undefined;
    if (token) {
      try {
        const p = verifyRefresh(token);
        await prisma.user.updateMany({ where: { id: p.sub, tokenVersion: p.v }, data: { tokenVersion: { increment: 1 } } });
      } catch {
        res.clearCookie(COOKIE, { path: "/api/auth" });
      }
    }
    res.clearCookie(COOKIE, { path: "/api/auth" });
    res.status(204).end();
  }),
);

authRouter.get(
  "/me",
  requireAuth,
  asyncHandler(async (req, res) => {
    res.json({ user: await publicUser(requireUser(req)) });
  }),
);
