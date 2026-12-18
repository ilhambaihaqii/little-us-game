import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import type { NextFunction, Request, RequestHandler, Response } from "express";
import multer from "multer";
import { config } from "../config.js";
import { HttpError, buildBootstrap } from "../store.js";
import { roomRegistry } from "../roomRegistry.js";
import { ALLOWED_MEDIA_TYPES, ALLOWED_AUDIO_TYPES, LIMITS } from "@little-us/shared";

export function asyncHandler(fn: (req: Request, res: Response, next: NextFunction) => Promise<any> | any): RequestHandler {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

export function bootstrapFor(userId: string) {
  return buildBootstrap(userId, (id) => roomRegistry.isUserOnline(id));
}

export const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: LIMITS.uploadBytes, files: 1 },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_MEDIA_TYPES.includes(file.mimetype)) {
      cb(new HttpError(415, `Tipe file ${file.mimetype} tidak didukung. Gunakan foto JPG/PNG/WEBP/GIF, video MP4/WEBM, atau audio MP3/WEBM/M4A/OGG/WAV.`));
      return;
    }
    cb(null, true);
  },
});

const MIME_EXT: Record<string, string> = {
  "image/jpeg": ".jpg", "image/png": ".png", "image/webp": ".webp", "image/gif": ".gif", "image/heic": ".heic", "image/heif": ".heif",
  "video/mp4": ".mp4", "video/webm": ".webm", "video/quicktime": ".mov",
  "audio/webm": ".webm", "audio/mpeg": ".mp3", "audio/mp4": ".m4a", "audio/wav": ".wav", "audio/x-wav": ".wav", "audio/ogg": ".ogg", "audio/m4a": ".m4a", "audio/x-m4a": ".m4a",
};

export function imageOnlyFilter(_req: Request, file: Express.Multer.File, cb: multer.FileFilterCallback): void {
  if (!file.mimetype.startsWith("image/") || !ALLOWED_MEDIA_TYPES.includes(file.mimetype)) {
    cb(new HttpError(415, "File harus berupa foto (JPG, PNG, WEBP, atau GIF)."));
    return;
  }
  cb(null, true);
}

/** Persist an uploaded file under the private uploads directory. Returns a relative storage path. */
export async function saveUploadedFile(file: Express.Multer.File, coupleId: string, prefix: string): Promise<{ storagePath: string; sizeBytes: number }> {
  if (!file) throw new HttpError(400, "File belum dipilih.");
  if (ALLOWED_AUDIO_TYPES.includes(file.mimetype) && file.size > LIMITS.audioBytes) {
    throw new HttpError(413, "Ukuran audio maksimal 15 MB.");
  }
  const ext = MIME_EXT[file.mimetype] || path.extname(file.originalname).toLowerCase().replace(/[^.a-z0-9]/g, "").slice(0, 8) || ".bin";
  const fileName = `${prefix}-${crypto.randomUUID()}${ext}`;
  const dir = path.join(config.uploadDir, coupleId);
  await fs.promises.mkdir(dir, { recursive: true });
  await fs.promises.writeFile(path.join(dir, fileName), file.buffer, { mode: 0o600 });
  return { storagePath: `${coupleId}/${fileName}`, sizeBytes: file.size };
}

/** Safely resolve a relative storage path inside the uploads directory (blocks traversal). */
export function resolveUploadPath(storagePath: string): string {
  const root = path.resolve(config.uploadDir);
  const resolved = path.resolve(root, storagePath);
  if (resolved !== root && !resolved.startsWith(root + path.sep)) {
    throw new HttpError(400, "Path file tidak valid.");
  }
  return resolved;
}

export async function removeUploadedFile(storagePath: string): Promise<void> {
  try {
    const full = resolveUploadPath(storagePath);
    await fs.promises.unlink(full);
  } catch {
    /* ignore missing files */
  }
}

export function cleanFileName(name: string): string {
  return String(name || "file").replace(/[\\/:*?"<>|\u0000-\u001f]/g, "_").slice(0, 120);
}

export function parseOptionalNumber(value: unknown): number | undefined {
  if (value === undefined || value === null || value === "") return undefined;
  const n = Number(value);
  return Number.isFinite(n) ? n : undefined;
}

export function isIsoDate(value: unknown): value is string {
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(new Date(`${value}T00:00:00Z`).getTime());
}

export function isHexColor(value: unknown): value is string {
  return typeof value === "string" && /^#[0-9a-fA-F]{6}$/.test(value);
}
