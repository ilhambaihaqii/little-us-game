import type { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";
import { config } from "../config.js";
import { getCoupleById, getMembership, getProfileById, HttpError, type Membership } from "../store.js";
import type { Couple, Profile } from "@little-us/types";

export interface AuthUser {
  id: string;
  email: string;
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

export function signToken(userId: string, email: string): string {
  return jwt.sign({ sub: userId, email }, config.jwtSecret, { expiresIn: "30d" });
}

export function verifyToken(token: string): AuthUser | null {
  try {
    const payload = jwt.verify(token, config.jwtSecret) as jwt.JwtPayload;
    if (!payload.sub || typeof payload.sub !== "string") return null;
    return { id: payload.sub, email: typeof payload.email === "string" ? payload.email : "" };
  } catch {
    return null;
  }
}

/** Express middleware: requires a valid Bearer token. */
export function requireAuth(req: Request, _res: Response, next: NextFunction): void {
  const header = req.headers.authorization;
  const token = header?.startsWith("Bearer ") ? header.slice(7).trim() : null;
  if (!token) return next(new HttpError(401, "Silakan masuk terlebih dahulu."));
  const user = verifyToken(token);
  if (!user) return next(new HttpError(401, "Sesi kamu sudah berakhir. Silakan masuk lagi."));
  if (!getProfileById(user.id)) return next(new HttpError(401, "Akun tidak ditemukan."));
  req.user = user;
  next();
}

/** Returns the authenticated user's couple context, or throws 403 if not paired yet. */
export function requireCouple(req: Request): { membership: Membership; couple: Couple; profile: Profile } {
  const userId = req.user?.id;
  if (!userId) throw new HttpError(401, "Silakan masuk terlebih dahulu.");
  const membership = getMembership(userId);
  if (!membership) throw new HttpError(403, "Buat atau gabung dunia pasangan terlebih dahulu.");
  const couple = getCoupleById(membership.coupleId);
  if (!couple) throw new HttpError(404, "Dunia pasangan tidak ditemukan.");
  const profile = getProfileById(userId);
  if (!profile) throw new HttpError(404, "Profil tidak ditemukan.");
  return { membership, couple, profile };
}
