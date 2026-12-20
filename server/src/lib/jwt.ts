import jwt from "jsonwebtoken";
import { config } from "../config.js";

export interface AccessPayload {
  sub: string;
}

export interface RefreshPayload {
  sub: string;
  v: number;
}

export const signAccess = (userId: string): string =>
  jwt.sign({ sub: userId }, config.accessSecret, { expiresIn: config.accessTtl as jwt.SignOptions["expiresIn"] });

export const signRefresh = (userId: string, version: number): string =>
  jwt.sign({ sub: userId, v: version }, config.refreshSecret, { expiresIn: `${config.refreshTtlDays}d` });

export const verifyAccess = (token: string): AccessPayload => jwt.verify(token, config.accessSecret) as AccessPayload;

export const verifyRefresh = (token: string): RefreshPayload => jwt.verify(token, config.refreshSecret) as RefreshPayload;
