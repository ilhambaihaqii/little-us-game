import { Router } from "express";
import { requireAuth, requireCouple } from "../middleware/auth.js";
import * as store from "../store.js";
import { roomRegistry } from "../roomRegistry.js";
import { asyncHandler, bootstrapFor, cleanFileName, parseOptionalNumber, removeUploadedFile, saveUploadedFile, upload, isIsoDate } from "../utils/http.js";
import {
  LIMITS,
  MEMORY_CATEGORIES,
  MEMORY_OBJECTS,
  MEMORY_OBJECT_MAP,
  REACTION_EMOJIS,
  clamp,
  clampToWorld,
  mediaKindFromMime,
} from "@little-us/shared";
import type { Memory, MemoryObjectType, MemoryObject, RoomZone } from "@little-us/types";

export const memoriesRouter = Router();

const CATEGORY_VALUES = MEMORY_CATEGORIES.map((c) => c.value);

function cleanText(value: unknown, max: number): string {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

function withObjects(memories: Memory[], coupleId: string): Memory[] {
  const objects = store.listMemoryObjects(coupleId);
  return memories.map((m) => ({ ...m, objects: objects.filter((o) => o.memoryId === m.id) }));
}

memoriesRouter.get(
  "/",
  requireAuth,
  asyncHandler(async (req, res) => {
    const { couple } = requireCouple(req);
    res.json({ memories: withObjects(store.listMemories(couple.id), couple.id) });
  }),
);

// ── Memory objects (3D garden / memory room) ─────────────────────────────────
// Removing an object never deletes the memory or its media.

memoriesRouter.post(
  "/objects",
  requireAuth,
  asyncHandler(async (req, res) => {
    const { couple } = requireCouple(req);
    const memory = store.getMemory(String(req.body?.memoryId ?? ""));
    if (!memory || memory.coupleId !== couple.id) throw new store.HttpError(404, "Kenangan tidak ditemukan.");
    const def = MEMORY_OBJECT_MAP[req.body?.objectType as MemoryObjectType];
    if (!def) throw new store.HttpError(400, "Jenis objek kenangan tidak dikenal.");
    const zone: "garden" | "memory_room" = def.zone;
    const xIn = Number(req.body?.x);
    const zIn = Number(req.body?.z);
    if (!Number.isFinite(xIn) || !Number.isFinite(zIn)) throw new store.HttpError(400, "Posisi objek tidak valid.");
    let pos = clampToWorld(xIn, zIn);
    if (zone === "garden") pos = { x: clamp(pos.x, -18, 18), z: clamp(pos.z, 6.4, 18.4) };
    else pos = { x: clamp(pos.x, 4.8, 18), z: clamp(pos.z, -1.8, 4.4) };
    const rotation = Number.isFinite(Number(req.body?.rotation)) ? Number(req.body.rotation) : 0;
    const scale = Number.isFinite(Number(req.body?.scale)) ? clamp(Number(req.body.scale), 0.6, 1.8) : 1;
    const label = cleanText(req.body?.label, 48) || memory.title.slice(0, 48);
    const obj = store.insertMemoryObject({
      coupleId: couple.id,
      memoryId: memory.id,
      objectType: def.type,
      zone,
      x: pos.x,
      y: Number.isFinite(Number(req.body?.y)) ? clamp(Number(req.body.y), 0, 3) : 0,
      z: pos.z,
      rotation,
      scale,
      label,
    });
    const room = roomRegistry.get(couple.id);
    if (room) {
      room.syncMemoryObject(obj);
      room.broadcastSystemMessage(`${def.label} "${obj.label}" ditambahkan ke ${zone === "garden" ? "Memory Garden" : "Memory Room"}. ✨`);
      room.notifyRefresh("memories");
    }
    res.status(201).json({ object: obj, bootstrap: bootstrapFor(req.user!.id) });
  }),
);

memoriesRouter.patch(
  "/objects/:objectId",
  requireAuth,
  asyncHandler(async (req, res) => {
    const { couple } = requireCouple(req);
    const existing = store.getMemoryObject(req.params.objectId);
    if (!existing || existing.coupleId !== couple.id) throw new store.HttpError(404, "Objek kenangan tidak ditemukan.");
    const patch: Partial<Pick<MemoryObject, "x" | "y" | "z" | "rotation" | "scale" | "label">> = {};
    if (req.body?.x !== undefined || req.body?.z !== undefined) {
      const nx = Number(req.body?.x ?? existing.x);
      const nz = Number(req.body?.z ?? existing.z);
      if (!Number.isFinite(nx) || !Number.isFinite(nz)) throw new store.HttpError(400, "Posisi objek tidak valid.");
      const pos = clampToWorld(nx, nz);
      patch.x = existing.zone === "garden" ? clamp(pos.x, -18, 18) : clamp(pos.x, 4.8, 18);
      patch.z = existing.zone === "garden" ? clamp(pos.z, 6.4, 18.4) : clamp(pos.z, -1.8, 4.4);
    }
    if (req.body?.y !== undefined && Number.isFinite(Number(req.body.y))) patch.y = clamp(Number(req.body.y), 0, 3);
    if (req.body?.rotation !== undefined && Number.isFinite(Number(req.body.rotation))) patch.rotation = Number(req.body.rotation);
    if (req.body?.scale !== undefined && Number.isFinite(Number(req.body.scale))) patch.scale = clamp(Number(req.body.scale), 0.6, 1.8);
    if (req.body?.label !== undefined) patch.label = cleanText(req.body.label, 48) || existing.label;
    const updated = store.updateMemoryObject(existing.id, patch);
    if (!updated) throw new store.HttpError(404, "Objek kenangan tidak ditemukan.");
    const room = roomRegistry.get(couple.id);
    if (room) {
      room.syncMemoryObject(updated);
      room.notifyRefresh("memories");
    }
    res.json({ object: updated, bootstrap: bootstrapFor(req.user!.id) });
  }),
);

memoriesRouter.delete(
  "/objects/:objectId",
  requireAuth,
  asyncHandler(async (req, res) => {
    const { couple } = requireCouple(req);
    const existing = store.getMemoryObject(req.params.objectId);
    if (!existing || existing.coupleId !== couple.id) throw new store.HttpError(404, "Objek kenangan tidak ditemukan.");
    // Only the 3D placement is removed. The memory and its original media stay untouched.
    store.deleteMemoryObject(existing.id);
    const room = roomRegistry.get(couple.id);
    if (room) {
      room.removeMemoryObjectFromState(existing.id);
      room.notifyRefresh("memories");
    }
    res.json({ removed: existing.id, bootstrap: bootstrapFor(req.user!.id) });
  }),
);

// ── Memories CRUD ────────────────────────────────────────────────────────────
memoriesRouter.post(
  "/",
  requireAuth,
  asyncHandler(async (req, res) => {
    const { couple } = requireCouple(req);
    const title = cleanText(req.body?.title, LIMITS.memoryTitle.max);
    if (!title) throw new store.HttpError(400, "Judul kenangan wajib diisi.");
    if (!isIsoDate(req.body?.eventDate)) throw new store.HttpError(400, "Tanggal kenangan tidak valid.");
    const category = CATEGORY_VALUES.includes(req.body?.category) ? req.body.category : "kenangan";
    const memory = store.createMemory(couple.id, req.user!.id, {
      title,
      description: cleanText(req.body?.description, LIMITS.memoryDescription.max),
      personalMessage: cleanText(req.body?.personalMessage, LIMITS.memoryDescription.max),
      eventDate: req.body.eventDate,
      location: cleanText(req.body?.location, 80),
      category,
      mood: cleanText(req.body?.mood, 8) || "🥰",
    });
    const room = roomRegistry.get(couple.id);
    if (room) {
      room.notifyRefresh("memories");
      room.broadcastSystemMessage(`Kenangan baru tersimpan: "${memory.title}" 📖`);
    }
    res.status(201).json({ memory: { ...memory, objects: [] }, bootstrap: bootstrapFor(req.user!.id) });
  }),
);

memoriesRouter.patch(
  "/:id",
  requireAuth,
  asyncHandler(async (req, res) => {
    const { couple } = requireCouple(req);
    const memory = store.getMemory(req.params.id);
    if (!memory || memory.coupleId !== couple.id) throw new store.HttpError(404, "Kenangan tidak ditemukan.");
    const patch: Partial<{ title: string; description: string; personalMessage: string; eventDate: string; location: string; category: string; mood: string }> = {};
    if (req.body?.title !== undefined) {
      const title = cleanText(req.body.title, LIMITS.memoryTitle.max);
      if (!title) throw new store.HttpError(400, "Judul kenangan wajib diisi.");
      patch.title = title;
    }
    if (req.body?.description !== undefined) patch.description = cleanText(req.body.description, LIMITS.memoryDescription.max);
    if (req.body?.personalMessage !== undefined) patch.personalMessage = cleanText(req.body.personalMessage, LIMITS.memoryDescription.max);
    if (req.body?.eventDate !== undefined) {
      if (!isIsoDate(req.body.eventDate)) throw new store.HttpError(400, "Tanggal kenangan tidak valid.");
      patch.eventDate = req.body.eventDate;
    }
    if (req.body?.location !== undefined) patch.location = cleanText(req.body.location, 80);
    if (req.body?.category !== undefined) {
      if (!CATEGORY_VALUES.includes(req.body.category)) throw new store.HttpError(400, "Kategori kenangan tidak dikenal.");
      patch.category = req.body.category;
    }
    if (req.body?.mood !== undefined) patch.mood = cleanText(req.body.mood, 8) || "🥰";
    const updated = store.updateMemory(memory.id, patch);
    const room = roomRegistry.get(couple.id);
    if (room) room.notifyRefresh("memories");
    res.json({ memory: updated, bootstrap: bootstrapFor(req.user!.id) });
  }),
);

memoriesRouter.delete(
  "/:id",
  requireAuth,
  asyncHandler(async (req, res) => {
    const { couple } = requireCouple(req);
    const memory = store.getMemory(req.params.id);
    if (!memory || memory.coupleId !== couple.id) throw new store.HttpError(404, "Kenangan tidak ditemukan.");
    for (const asset of memory.assets) await removeUploadedFile(asset.storagePath);
    store.deleteMemory(memory.id);
    const room = roomRegistry.get(couple.id);
    if (room) {
      room.removeMemoryObjectsForMemory(memory.id);
      room.notifyRefresh("memories");
    }
    res.json({ removed: memory.id, bootstrap: bootstrapFor(req.user!.id) });
  }),
);

// ── Media assets (photos, videos, voice notes) ───────────────────────────────
memoriesRouter.post(
  "/:id/assets",
  requireAuth,
  upload.single("file"),
  asyncHandler(async (req, res) => {
    const { couple } = requireCouple(req);
    const memory = store.getMemory(req.params.id);
    if (!memory || memory.coupleId !== couple.id) throw new store.HttpError(404, "Kenangan tidak ditemukan.");
    if (!req.file) throw new store.HttpError(400, "Pilih file foto, video, atau rekaman suara terlebih dahulu.");
    const kind = mediaKindFromMime(req.file.mimetype);
    if (!kind) throw new store.HttpError(415, "Tipe file tidak didukung.");
    if (memory.assets.length >= LIMITS.maxAssetsPerMemory) {
      throw new store.HttpError(400, `Maksimal ${LIMITS.maxAssetsPerMemory} media per kenangan.`);
    }
    const { storagePath, sizeBytes } = await saveUploadedFile(req.file, couple.id, `memory-${kind}`);
    const asset = store.addMemoryAsset({
      memoryId: memory.id,
      coupleId: couple.id,
      kind,
      storagePath,
      mimeType: req.file.mimetype,
      fileName: cleanFileName(req.file.originalname || `${kind}.bin`),
      sizeBytes,
      durationSeconds: parseOptionalNumber(req.body?.durationSeconds) ?? null,
    });
    const room = roomRegistry.get(couple.id);
    if (room) room.notifyRefresh("memories");
    res.status(201).json({ asset, memory: store.getMemory(memory.id), bootstrap: bootstrapFor(req.user!.id) });
  }),
);

memoriesRouter.delete(
  "/:id/assets/:assetId",
  requireAuth,
  asyncHandler(async (req, res) => {
    const { couple } = requireCouple(req);
    const asset = store.getMemoryAsset(req.params.assetId);
    if (!asset || asset.coupleId !== couple.id || asset.memoryId !== req.params.id) {
      throw new store.HttpError(404, "Media kenangan tidak ditemukan.");
    }
    await removeUploadedFile(asset.storagePath);
    store.deleteMemoryAsset(asset.id);
    const room = roomRegistry.get(couple.id);
    if (room) room.notifyRefresh("memories");
    res.json({ memory: store.getMemory(req.params.id), bootstrap: bootstrapFor(req.user!.id) });
  }),
);

// ── Comments & reactions ─────────────────────────────────────────────────────
memoriesRouter.post(
  "/:id/comments",
  requireAuth,
  asyncHandler(async (req, res) => {
    const { couple } = requireCouple(req);
    const memory = store.getMemory(req.params.id);
    if (!memory || memory.coupleId !== couple.id) throw new store.HttpError(404, "Kenangan tidak ditemukan.");
    const body = cleanText(req.body?.body, LIMITS.comment.max);
    if (!body) throw new store.HttpError(400, "Tulis komentar terlebih dahulu.");
    const comment = store.addMemoryComment(memory.id, couple.id, req.user!.id, body);
    roomRegistry.get(couple.id)?.notifyRefresh("memories");
    res.status(201).json({ comment, memory: store.getMemory(memory.id) });
  }),
);

memoriesRouter.post(
  "/:id/reactions",
  requireAuth,
  asyncHandler(async (req, res) => {
    const { couple } = requireCouple(req);
    const memory = store.getMemory(req.params.id);
    if (!memory || memory.coupleId !== couple.id) throw new store.HttpError(404, "Kenangan tidak ditemukan.");
    const emoji = String(req.body?.emoji ?? "");
    if (!REACTION_EMOJIS.includes(emoji)) throw new store.HttpError(400, "Reaksi tidak dikenal.");
    const reactions = store.toggleMemoryReaction(memory.id, couple.id, req.user!.id, emoji);
    roomRegistry.get(couple.id)?.notifyRefresh("memories");
    res.json({ reactions, memory: store.getMemory(memory.id) });
  }),
);

// Silence unused import warning for MEMORY_OBJECTS (kept for API symmetry / future validation).
void MEMORY_OBJECTS;
void (null as unknown as RoomZone);
