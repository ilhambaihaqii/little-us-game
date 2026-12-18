import crypto from "node:crypto";
import { config } from "./config.js";

const MEDIA_TTL_SECONDS = Number(process.env.MEDIA_URL_TTL_SECONDS || 12 * 60 * 60);

function sigFor(scope: string, assetId: string, exp: number): string {
  return crypto.createHmac("sha256", config.jwtSecret).update(`${scope}:${assetId}:${exp}`).digest("hex").slice(0, 40);
}

/** Create a short-lived signed URL for private media. */
export function signedMediaUrl(scope: "memory" | "gift", assetId: string, nowMs = Date.now()): string {
  const exp = Math.floor(nowMs / 1000) + MEDIA_TTL_SECONDS;
  return `/api/media/${scope}/${assetId}?exp=${exp}&sig=${sigFor(scope, assetId, exp)}`;
}

export function verifyMediaSignature(scope: string, assetId: string, expRaw: unknown, sigRaw: unknown): boolean {
  const exp = Number(expRaw);
  const sig = String(sigRaw || "");
  if (!Number.isFinite(exp) || exp * 1000 < Date.now()) return false;
  const expected = sigFor(scope, assetId, exp);
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
