import { Router } from "express";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { requireAuth, signToken } from "../middleware/auth.js";
import * as store from "../store.js";
import { roomRegistry } from "../roomRegistry.js";
import { asyncHandler, bootstrapFor, isHexColor } from "../utils/http.js";
import { LIMITS } from "@little-us/shared";

export const authRouter = Router();

const registerSchema = z.object({
  email: z.string().trim().email("Format email tidak valid.").max(120),
  password: z.string().min(6, "Kata sandi minimal 6 karakter.").max(128),
  displayName: z
    .string()
    .trim()
    .min(LIMITS.displayName.min, "Nama minimal 2 karakter.")
    .max(LIMITS.displayName.max, "Nama maksimal 24 karakter."),
});

authRouter.post(
  "/register",
  asyncHandler(async (req, res) => {
    const parsed = registerSchema.safeParse(req.body);
    if (!parsed.success) throw new store.HttpError(400, parsed.error.issues[0]?.message || "Data pendaftaran tidak valid.");
    const { email, password, displayName } = parsed.data;
    if (store.getProfileWithSecretByEmail(email)) throw new store.HttpError(409, "Email ini sudah terdaftar. Silakan masuk.");
    const passwordHash = await bcrypt.hash(password, 10);
    const profile = store.createProfile({ email, passwordHash, displayName });
    const token = signToken(profile.id, profile.email);
    res.status(201).json({ token, profile, couple: null, bootstrap: bootstrapFor(profile.id) });
  }),
);

const loginSchema = z.object({
  email: z.string().trim().email("Format email tidak valid."),
  password: z.string().min(1, "Kata sandi wajib diisi."),
});

authRouter.post(
  "/login",
  asyncHandler(async (req, res) => {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) throw new store.HttpError(400, parsed.error.issues[0]?.message || "Data masuk tidak valid.");
    const account = store.getProfileWithSecretByEmail(parsed.data.email);
    const genericError = "Email atau kata sandi salah.";
    if (!account) throw new store.HttpError(401, genericError);
    const valid = await bcrypt.compare(parsed.data.password, account.passwordHash);
    if (!valid) throw new store.HttpError(401, genericError);
    const token = signToken(account.id, account.email);
    const { passwordHash: _hash, ...profile } = account;
    res.json({ token, profile, couple: store.getCoupleById(store.getMembership(account.id)?.coupleId ?? "") ?? null, bootstrap: bootstrapFor(account.id) });
  }),
);

authRouter.get(
  "/me",
  requireAuth,
  asyncHandler(async (req, res) => {
    res.json(bootstrapFor(req.user!.id));
  }),
);

const profileSchema = z.object({
  displayName: z.string().trim().min(LIMITS.displayName.min).max(LIMITS.displayName.max).optional(),
  avatarColor: z.string().optional(),
});

authRouter.patch(
  "/profile",
  requireAuth,
  asyncHandler(async (req, res) => {
    const parsed = profileSchema.safeParse(req.body);
    if (!parsed.success) throw new store.HttpError(400, parsed.error.issues[0]?.message || "Data profil tidak valid.");
    if (parsed.data.avatarColor !== undefined && !isHexColor(parsed.data.avatarColor)) throw new store.HttpError(400, "Warna avatar tidak valid.");
    store.updateProfile(req.user!.id, parsed.data);
    const membership = store.getMembership(req.user!.id);
    if (membership) {
      const room = roomRegistry.get(membership.coupleId);
      if (room) {
        room.notifyRefresh("bootstrap");
        if (parsed.data.displayName) room.broadcastSystemMessage(`${parsed.data.displayName} mengganti namanya. ✨`);
      }
    }
    res.json(bootstrapFor(req.user!.id));
  }),
);
