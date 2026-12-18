import { Router } from "express";
import { z } from "zod";
import { requireAuth, requireCouple } from "../middleware/auth.js";
import * as store from "../store.js";
import { roomRegistry } from "../roomRegistry.js";
import { asyncHandler, bootstrapFor, isIsoDate } from "../utils/http.js";
import { LIMITS } from "@little-us/shared";

export const coupleRouter = Router();

const createSchema = z.object({
  name: z.string().trim().max(LIMITS.coupleName.max).optional(),
  anniversaryDate: z.string().optional().nullable(),
  togetherSince: z.string().optional().nullable(),
});

coupleRouter.post(
  "/create",
  requireAuth,
  asyncHandler(async (req, res) => {
    const parsed = createSchema.safeParse(req.body ?? {});
    if (!parsed.success) throw new store.HttpError(400, "Data dunia tidak valid.");
    const { name, anniversaryDate, togetherSince } = parsed.data;
    if (name && name.length < LIMITS.coupleName.min) throw new store.HttpError(400, "Nama dunia minimal 2 karakter.");
    if (anniversaryDate && !isIsoDate(anniversaryDate)) throw new store.HttpError(400, "Tanggal anniversary tidak valid.");
    if (togetherSince && !isIsoDate(togetherSince)) throw new store.HttpError(400, "Tanggal bersama tidak valid.");
    const couple = store.createCouple(req.user!.id, {
      name: name || undefined,
      anniversaryDate: anniversaryDate || null,
      togetherSince: togetherSince || null,
    });
    res.status(201).json({ couple, bootstrap: bootstrapFor(req.user!.id) });
  }),
);

const joinSchema = z.object({ inviteCode: z.string().trim().min(4).max(12) });

coupleRouter.post(
  "/join",
  requireAuth,
  asyncHandler(async (req, res) => {
    const parsed = joinSchema.safeParse(req.body);
    if (!parsed.success) throw new store.HttpError(400, "Masukkan kode undangan yang valid.");
    const couple = store.joinCouple(req.user!.id, parsed.data.inviteCode);
    const room = roomRegistry.get(couple.id);
    const profile = store.getProfileById(req.user!.id);
    if (room && profile) {
      room.broadcastSystemMessage(`${profile.displayName} bergabung ke dunia kalian! 🎉`);
      room.notifyRefresh("bootstrap");
    }
    res.json({ couple, bootstrap: bootstrapFor(req.user!.id) });
  }),
);

const updateSchema = z.object({
  name: z.string().trim().min(LIMITS.coupleName.min).max(LIMITS.coupleName.max).optional(),
  anniversaryDate: z.string().optional().nullable(),
  togetherSince: z.string().optional().nullable(),
});

coupleRouter.patch(
  "/",
  requireAuth,
  asyncHandler(async (req, res) => {
    const { couple } = requireCouple(req);
    const parsed = updateSchema.safeParse(req.body ?? {});
    if (!parsed.success) throw new store.HttpError(400, parsed.error.issues[0]?.message || "Data dunia tidak valid.");
    if (parsed.data.anniversaryDate && !isIsoDate(parsed.data.anniversaryDate)) throw new store.HttpError(400, "Tanggal anniversary tidak valid.");
    if (parsed.data.togetherSince && !isIsoDate(parsed.data.togetherSince)) throw new store.HttpError(400, "Tanggal bersama tidak valid.");
    const updated = store.updateCouple(couple.id, parsed.data);
    roomRegistry.get(couple.id)?.notifyRefresh("bootstrap");
    res.json({ couple: updated, bootstrap: bootstrapFor(req.user!.id) });
  }),
);

coupleRouter.post(
  "/invite/regenerate",
  requireAuth,
  asyncHandler(async (req, res) => {
    const { couple, membership } = requireCouple(req);
    if (membership.role !== "owner") throw new store.HttpError(403, "Hanya pembuat dunia yang dapat membuat ulang kode undangan.");
    if (store.getMembers(couple.id).length >= 2) throw new store.HttpError(409, "Kode undangan tidak diperlukan lagi karena dunia sudah berisi dua orang.");
    const updated = store.regenerateInviteCode(couple.id);
    res.json({ couple: updated });
  }),
);
