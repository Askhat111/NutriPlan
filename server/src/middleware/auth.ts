import type { NextFunction, Request, Response } from "express";
import { HttpError } from "../lib/http.js";
import { verifyAccess } from "../lib/jwt.js";

const extract = (req: Request): string | null => {
  const h = req.headers.authorization;
  if (!h || !h.startsWith("Bearer ")) return null;
  return h.slice(7);
};

export const requireAuth = (req: Request, _res: Response, next: NextFunction): void => {
  const token = extract(req);
  if (!token) return next(new HttpError(401, "Authentication required", "unauthorized"));
  try {
    req.userId = verifyAccess(token).sub;
    next();
  } catch {
    next(new HttpError(401, "Invalid or expired token", "token_expired"));
  }
};

export const optionalAuth = (req: Request, _res: Response, next: NextFunction): void => {
  const token = extract(req);
  if (token) {
    try {
      req.userId = verifyAccess(token).sub;
    } catch {
      req.userId = undefined;
    }
  }
  next();
};
