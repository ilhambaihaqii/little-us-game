import { Router } from "express";
import { requireAuth, requireCouple } from "../middleware/auth.js";
import * as store from "../store.js";
import { roomRegistry } from "../roomRegistry.js";
import {
  asyncHandler,
  bootstrapFor,
  cleanFileName,
  isIsoDate,
  removeUploadedFile,
  saveUploadedFile,
  upload,
} from "../utils/http.js";
import { GIFT_CATALOG_SEED, LIMITS, clamp, clampToWorld, zoneAt } from "@little-us/shared";
import type { GiftInput, GiftPlacement, RoomZone } from "@little-us/types";

export const giftsRouter = Router();
export const giftPlacementsRouter = Router();

const ROOM_ZONES: RoomZone[] = ["living", "bedroom", "kitchen", "bathroom", "garden", "balcony", "memory_room"];
const CATALOG_IDS = new Set(GIFT_CATALOG_SEED.map((g) => g.id));

function cleanText(value: unknown, max: number): string {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

function clampPlacement(room: RoomZone, xIn: number, zIn: number): { x: number; z: number } {
  const pos = clampToWorld(xIn, zIn);
  if (room === "garden") return { x: clamp(pos.x, -18, 18), z: clamp(pos.z, 6.4, 18.4) };
  if (room === "memory_room") return { x: clamp(pos.x, 4.8, 18), z: clamp(pos.z, -1.8, 4.4) };
  if (room === "balcony") return { x: clamp(pos.x, -3.8, 3.8), z: clamp(pos.z, 4.7, 5.5) };
  return pos;
}

// ── Catalog ──────────────────────────────────────────────────────────────────
giftsRouter.get(
  "/catalog",
  requireAuth,
  asyncHandler(async (_req, res) => {
    res.json({ catalog: store.listGiftCatalog() });
  }),
);

giftsRouter.get(
  "/",
  requireAuth,
  asyncHandler(async (req, res) => {
    const { couple } = requireCouple(req);
    res.json({ gifts: store.listGifts(couple.id), history: store.listGiftHistory(couple.id) });
  }),
);

// ── Add new gift (no partner approval required) ──────────────────────────────
giftsRouter.post(
  "/",
  requireAuth,
  asyncHandler(async (req, res) => {
    const { couple, membership } = requireCouple(req);
    const body = req.body ?? {};
    const catalog = store.getGiftCatalogItem(String(body.catalogId ?? "")) ?? GIFT_CATALOG_SEED.find((g) => g.id === body.catalogId);
    if (!catalog || !CATALOG_IDS.has(catalog.id)) throw new store.HttpError(400, "Model hadiah tidak ditemukan di katalog.");
    const name = cleanText(body.name, LIMITS.giftName.max);
    if (!name) throw new store.HttpError(400, "Nama hadiah wajib diisi.");
    if (!isIsoDate(body.givenDate)) throw new store.HttpError(400, "Tanggal hadiah tidak valid.");
    const members = store.getMembers(couple.id);
    const giverId = String(body.giverId || req.user!.id);
    const partner = members.find((m) => m.userId !== giverId);
    const receiverId = String(body.receiverId || partner?.userId || giverId);
    if (!members.some((m) => m.userId === giverId) || !members.some((m) => m.userId === receiverId)) {
      throw new store.HttpError(400, "Pemberi dan penerima harus anggota dunia ini.");
    }
    const input: GiftInput = {
      catalogId: catalog.id,
      name,
      givenDate: body.givenDate,
      giverId,
      receiverId,
      message: cleanText(body.message, LIMITS.giftMessage.max),
      story: cleanText(body.story, LIMITS.giftStory.max),
      customization: {
        color: typeof body.customization?.color === "string" ? body.customization.color : catalog.defaultColor,
        accessory: typeof body.customization?.accessory === "string" ? body.customization.accessory : catalog.defaultAccessory,
        ribbonColor: typeof body.customization?.ribbonColor === "string" ? body.customization.ribbonColor : "#F4B6C8",
        charm: body.customization?.charm ? String(body.customization.charm).slice(0, 24) : null,
        engraving: body.customization?.engraving ? String(body.customization.engraving).slice(0, 40) : null,
        scale: Number.isFinite(Number(body.customization?.scale)) ? clamp(Number(body.customization.scale), 0.75, 1.35) : 1,
      },
    };
    const gift = store.createGift(couple.id, req.user!.id, input);
    const room = roomRegistry.get(couple.id);
    if (room) {
      room.refreshGiftState();
      const actor = store.getProfileById(req.user!.id)?.displayName || "Pasanganmu";
      room.broadcastSystemMessage(`${actor} menambahkan hadiah baru ke koleksi: ${gift.name} 🎁`);
    }
    void membership;
    res.status(201).json({ gift, bootstrap: bootstrapFor(req.user!.id) });
  }),
);

// ── Update gift details ──────────────────────────────────────────────────────
giftsRouter.patch(
  "/:id",
  requireAuth,
  asyncHandler(async (req, res) => {
    const { couple } = requireCouple(req);
    const gift = store.getGift(req.params.id);
    if (!gift || gift.coupleId !== couple.id) throw new store.HttpError(404, "Hadiah tidak ditemukan.");
    const patch: Partial<Pick<typeof gift, "name" | "givenDate" | "giverId" | "receiverId" | "message" | "story">> = {};
    if (req.body?.name !== undefined) {
      const name = cleanText(req.body.name, LIMITS.giftName.max);
      if (!name) throw new store.HttpError(400, "Nama hadiah wajib diisi.");
      patch.name = name;
    }
    if (req.body?.givenDate !== undefined) {
      if (!isIsoDate(req.body.givenDate)) throw new store.HttpError(400, "Tanggal hadiah tidak valid.");
      patch.givenDate = req.body.givenDate;
    }
    const members = store.getMembers(couple.id);
    if (req.body?.giverId !== undefined) {
      if (!members.some((m) => m.userId === req.body.giverId)) throw new store.HttpError(400, "Pemberi harus anggota dunia ini.");
      patch.giverId = req.body.giverId;
    }
    if (req.body?.receiverId !== undefined) {
      if (!members.some((m) => m.userId === req.body.receiverId)) throw new store.HttpError(400, "Penerima harus anggota dunia ini.");
      patch.receiverId = req.body.receiverId;
    }
    if (req.body?.message !== undefined) patch.message = cleanText(req.body.message, LIMITS.giftMessage.max);
    if (req.body?.story !== undefined) patch.story = cleanText(req.body.story, LIMITS.giftStory.max);
    const updated = store.updateGift(gift.id, req.user!.id, patch);
    roomRegistry.get(couple.id)?.refreshGiftState();
    res.json({ gift: updated, bootstrap: bootstrapFor(req.user!.id) });
  }),
);

giftsRouter.delete(
  "/:id",
  requireAuth,
  asyncHandler(async (req, res) => {
    const { couple } = requireCouple(req);
    const gift = store.getGift(req.params.id);
    if (!gift || gift.coupleId !== couple.id) throw new store.HttpError(404, "Hadiah tidak ditemukan.");
    for (const asset of gift.assets) await removeUploadedFile(asset.storagePath);
    store.deleteGift(gift.id);
    const room = roomRegistry.get(couple.id);
    if (room) {
      room.refreshGiftState();
      room.broadcastSystemMessage(`Hadiah "${gift.name}" dihapus dari koleksi.`);
    }
    res.json({ removed: gift.id, bootstrap: bootstrapFor(req.user!.id) });
  }),
);

// ── Customization ────────────────────────────────────────────────────────────
giftsRouter.post(
  "/:id/customize",
  requireAuth,
  asyncHandler(async (req, res) => {
    const { couple } = requireCouple(req);
    const gift = store.getGift(req.params.id);
    if (!gift || gift.coupleId !== couple.id) throw new store.HttpError(404, "Hadiah tidak ditemukan.");
    const updated = store.customizeGift(gift.id, req.user!.id, {
      color: req.body?.color,
      accessory: req.body?.accessory,
      ribbonColor: req.body?.ribbonColor,
      charm: req.body?.charm,
      engraving: req.body?.engraving,
      scale: req.body?.scale,
    });
    roomRegistry.get(couple.id)?.refreshGiftState();
    res.json({ gift: updated, bootstrap: bootstrapFor(req.user!.id) });
  }),
);

// ── Gift photos ──────────────────────────────────────────────────────────────
giftsRouter.post(
  "/:id/assets",
  requireAuth,
  upload.single("file"),
  asyncHandler(async (req, res) => {
    const { couple } = requireCouple(req);
    const gift = store.getGift(req.params.id);
    if (!gift || gift.coupleId !== couple.id) throw new store.HttpError(404, "Hadiah tidak ditemukan.");
    if (!req.file) throw new store.HttpError(400, "Pilih foto hadiah terlebih dahulu.");
    if (!req.file.mimetype.startsWith("image/")) throw new store.HttpError(415, "File harus berupa foto (JPG, PNG, WEBP, atau GIF).");
    const { storagePath, sizeBytes } = await saveUploadedFile(req.file, couple.id, "gift-photo");
    const asset = store.addGiftAsset({
      giftId: gift.id,
      coupleId: couple.id,
      storagePath,
      mimeType: req.file.mimetype,
      fileName: cleanFileName(req.file.originalname || "gift-photo.jpg"),
      sizeBytes,
    });
    store.addGiftHistory(gift.id, couple.id, req.user!.id, "photo_added", gift.name);
    roomRegistry.get(couple.id)?.refreshGiftState();
    res.status(201).json({ asset, gift: store.getGift(gift.id), bootstrap: bootstrapFor(req.user!.id) });
  }),
);

giftsRouter.delete(
  "/:id/assets/:assetId",
  requireAuth,
  asyncHandler(async (req, res) => {
    const { couple } = requireCouple(req);
    const asset = store.getGiftAsset(req.params.assetId);
    if (!asset || asset.coupleId !== couple.id || asset.giftId !== req.params.id) {
      throw new store.HttpError(404, "Foto hadiah tidak ditemukan.");
    }
    await removeUploadedFile(asset.storagePath);
    store.deleteGiftAsset(asset.id);
    roomRegistry.get(couple.id)?.refreshGiftState();
    res.json({ gift: store.getGift(req.params.id), bootstrap: bootstrapFor(req.user!.id) });
  }),
);

// ── Placement (display in the world; independent from gift ownership) ────────
giftsRouter.post(
  "/:id/place",
  requireAuth,
  asyncHandler(async (req, res) => {
    const { couple } = requireCouple(req);
    const gift = store.getGift(req.params.id);
    if (!gift || gift.coupleId !== couple.id) throw new store.HttpError(404, "Hadiah tidak ditemukan.");
    if (gift.category === "wearable") throw new store.HttpError(400, "Hadiah wearable dipakai di karakter, bukan dipajang di ruangan.");
    if (gift.placements.length >= 8) throw new store.HttpError(400, "Hadiah ini sudah dipajang di 8 tempat. Kurangi dulu salah satunya.");
    const xIn = Number(req.body?.x);
    const zIn = Number(req.body?.z);
    if (!Number.isFinite(xIn) || !Number.isFinite(zIn)) throw new store.HttpError(400, "Posisi pajangan tidak valid.");
    let room = (typeof req.body?.room === "string" && ROOM_ZONES.includes(req.body.room as RoomZone) ? req.body.room : zoneAt(xIn, zIn)) as RoomZone;
    if (room === "balcony") room = "living";
    const pos = clampPlacement(room, xIn, zIn);
    const rotation = Number.isFinite(Number(req.body?.rotation)) ? Number(req.body.rotation) : 0;
    const y = Number.isFinite(Number(req.body?.y)) ? clamp(Number(req.body.y), 0, 3) : 0;
    const placement = store.addGiftPlacement({ giftId: gift.id, coupleId: couple.id, room, x: pos.x, y, z: pos.z, rotation, actorId: req.user!.id });
    const live = roomRegistry.get(couple.id);
    if (live) {
      live.syncGiftPlacement(placement);
      live.refreshGiftState();
      live.broadcastSystemMessage(`${gift.name} dipajang di ${room === "memory_room" ? "Gift Display Room" : room === "garden" ? "taman" : "rumah"}. 🎀`);
    }
    res.status(201).json({ placement, gift: store.getGift(gift.id), bootstrap: bootstrapFor(req.user!.id) });
  }),
);

function removePlacement(placementId: string, coupleId: string, actorId: string): GiftPlacement {
  const placement = store.getGiftPlacement(placementId);
  if (!placement || placement.coupleId !== coupleId) throw new store.HttpError(404, "Pajangan hadiah tidak ditemukan.");
  // Removing the placement keeps the gift, its photos, customization, and history intact.
  store.deleteGiftPlacement(placementId, actorId);
  const room = roomRegistry.get(coupleId);
  if (room) {
    room.removeGiftPlacementFromState(placementId);
    room.refreshGiftState();
  }
  return placement;
}

giftsRouter.delete(
  "/:id/placements/:placementId",
  requireAuth,
  asyncHandler(async (req, res) => {
    const { couple } = requireCouple(req);
    const placement = store.getGiftPlacement(req.params.placementId);
    if (!placement || placement.coupleId !== couple.id || placement.giftId !== req.params.id) {
      throw new store.HttpError(404, "Pajangan hadiah tidak ditemukan.");
    }
    removePlacement(placement.id, couple.id, req.user!.id);
    res.json({ removed: placement.id, gift: store.getGift(req.params.id), bootstrap: bootstrapFor(req.user!.id) });
  }),
);

giftPlacementsRouter.delete(
  "/:placementId",
  requireAuth,
  asyncHandler(async (req, res) => {
    const { couple } = requireCouple(req);
    const placement = removePlacement(req.params.placementId, couple.id, req.user!.id);
    res.json({ removed: placement.id, gift: store.getGift(placement.giftId), bootstrap: bootstrapFor(req.user!.id) });
  }),
);

// ── Wearables ────────────────────────────────────────────────────────────────
giftsRouter.post(
  "/:id/equip",
  requireAuth,
  asyncHandler(async (req, res) => {
    const { couple } = requireCouple(req);
    const gift = store.getGift(req.params.id);
    if (!gift || gift.coupleId !== couple.id) throw new store.HttpError(404, "Hadiah tidak ditemukan.");
    store.equipGift(gift.id, req.user!.id);
    const room = roomRegistry.get(couple.id);
    if (room) {
      room.refreshGiftState();
      const me = store.getProfileById(req.user!.id)?.displayName || "Pasanganmu";
      room.broadcastSystemMessage(`${me} memakai ${gift.name} ✨`);
    }
    res.json({ gift: store.getGift(gift.id), bootstrap: bootstrapFor(req.user!.id) });
  }),
);

giftsRouter.post(
  "/:id/unequip",
  requireAuth,
  asyncHandler(async (req, res) => {
    const { couple } = requireCouple(req);
    const gift = store.getGift(req.params.id);
    if (!gift || gift.coupleId !== couple.id) throw new store.HttpError(404, "Hadiah tidak ditemukan.");
    if (!gift.equipment || gift.equipment.userId !== req.user!.id) throw new store.HttpError(403, "Kamu tidak sedang memakai hadiah ini.");
    store.unequipGift(gift.id, req.user!.id);
    roomRegistry.get(couple.id)?.refreshGiftState();
    res.json({ gift: store.getGift(gift.id), bootstrap: bootstrapFor(req.user!.id) });
  }),
);
