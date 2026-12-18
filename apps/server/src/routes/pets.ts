import { Router } from "express";
import { z } from "zod";
import { requireAuth, requireCouple } from "../middleware/auth.js";
import * as store from "../store.js";
import { roomRegistry } from "../roomRegistry.js";
import { asyncHandler, bootstrapFor, isHexColor } from "../utils/http.js";
import { LIMITS, PET_ACCESSORIES, PET_ACTIONS, PET_ADOPTION_FEE, PET_SPECIES } from "@little-us/shared";
import type { Pet, PetAccessory, PetSpecies } from "@little-us/types";

export const petsRouter = Router();

const MAX_PETS = 8;

/** Adopt a new pet with shared coins. */
petsRouter.post(
  "/adopt",
  requireAuth,
  asyncHandler(async (req, res) => {
    const { couple } = requireCouple(req);
    const existing = store.listPets(couple.id);
    if (existing.length >= MAX_PETS) throw new store.HttpError(400, `Rumah kalian sudah penuh dengan ${MAX_PETS} hewan peliharaan.`);
    const speciesDef = PET_SPECIES.find((s) => s.value === req.body?.species);
    if (!speciesDef) throw new store.HttpError(400, "Jenis hewan tidak dikenal. Pilih kucing, anjing, atau kelinci.");
    const name = String(req.body?.name ?? "").trim();
    if (name.length < LIMITS.petName.min || name.length > LIMITS.petName.max) {
      throw new store.HttpError(400, `Nama hewan harus ${LIMITS.petName.min}-${LIMITS.petName.max} karakter.`);
    }
    const accessory = String(req.body?.accessory ?? "none") as PetAccessory;
    if (!PET_ACCESSORIES.some((a) => a.value === accessory)) throw new store.HttpError(400, "Aksesori tidak tersedia.");
    const color = isHexColor(req.body?.color) && req.body.color ? req.body.color : speciesDef.colors[0];

    store.spendCoins(couple.id, PET_ADOPTION_FEE);
    let pet: Pet;
    try {
      pet = store.insertPet({
        coupleId: couple.id,
        species: speciesDef.value as PetSpecies,
        name,
        color,
        accessory,
        createdBy: req.user!.id,
        x: speciesDef.value === "rabbit" ? 6.2 : speciesDef.value === "dog" ? -1.4 : 2.1,
        z: speciesDef.value === "rabbit" ? 9.2 : 2.2,
        room: speciesDef.value === "rabbit" ? "garden" : "living",
      });
    } catch (err) {
      store.addCoins(couple.id, PET_ADOPTION_FEE);
      throw err;
    }
    const room = roomRegistry.get(couple.id);
    if (room) {
      room.addPetToState(pet);
      room.updateCoins(store.getCoupleById(couple.id)?.coins ?? 0);
      room.broadcastSystemMessage(`Telah bergabung anggota baru: ${pet.name} ${speciesDef.emoji} 🐾`);
    }
    res.status(201).json({ pet, bootstrap: bootstrapFor(req.user!.id) });
  }),
);

const patchSchema = z.object({
  name: z.string().trim().min(LIMITS.petName.min).max(LIMITS.petName.max).optional(),
  accessory: z.string().optional(),
  color: z.string().optional(),
});

/** Rename / recolor / accessorize a pet. */
petsRouter.patch(
  "/:id",
  requireAuth,
  asyncHandler(async (req, res) => {
    const { couple } = requireCouple(req);
    const pet = store.getPet(req.params.id);
    if (!pet || pet.coupleId !== couple.id) throw new store.HttpError(404, "Hewan peliharaan tidak ditemukan.");
    const parsed = patchSchema.safeParse(req.body ?? {});
    if (!parsed.success) throw new store.HttpError(400, parsed.error.issues[0]?.message || "Data hewan tidak valid.");
    if (parsed.data.accessory !== undefined && !PET_ACCESSORIES.some((a) => a.value === parsed.data.accessory)) {
      throw new store.HttpError(400, "Aksesori tidak tersedia.");
    }
    if (parsed.data.color !== undefined && !isHexColor(parsed.data.color)) throw new store.HttpError(400, "Warna tidak valid.");
    const updated = store.updatePet(pet.id, {
      ...(parsed.data.name !== undefined ? { name: parsed.data.name } : {}),
      ...(parsed.data.accessory !== undefined ? { accessory: parsed.data.accessory as PetAccessory } : {}),
      ...(parsed.data.color !== undefined ? { color: parsed.data.color } : {}),
    });
    if (!updated) throw new store.HttpError(404, "Hewan peliharaan tidak ditemukan.");
    const room = roomRegistry.get(couple.id);
    if (room) room.syncPetFromDb(updated);
    res.json({ pet: updated, bootstrap: bootstrapFor(req.user!.id) });
  }),
);

/** Feed / play / pet / bathe / walk / follow. Uses the live room when available. */
petsRouter.post(
  "/:id/action",
  requireAuth,
  asyncHandler(async (req, res) => {
    const { couple } = requireCouple(req);
    const pet = store.getPet(req.params.id);
    if (!pet || pet.coupleId !== couple.id) throw new store.HttpError(404, "Hewan peliharaan tidak ditemukan.");
    const action = String(req.body?.action ?? "");
    const def = PET_ACTIONS.find((a) => a.action === action);
    if (!def) throw new store.HttpError(400, "Aksi pet tidak dikenal.");
    const room = roomRegistry.get(couple.id);
    if (room) {
      room.petActionFromRest(req.user!.id, pet.id, action);
    } else {
      // Offline fallback: apply the same rules straight to the database.
      const next: Partial<Pet> = { lastInteractionAt: new Date().toISOString() };
      switch (action) {
        case "feed":
          store.spendCoins(couple.id, def.cost);
          next.hunger = pet.hunger + 24;
          next.happiness = pet.happiness + 4;
          break;
        case "play":
          next.happiness = pet.happiness + 18;
          next.cleanliness = pet.cleanliness - 6;
          next.hunger = pet.hunger - 3;
          break;
        case "pet":
          next.happiness = pet.happiness + 8;
          break;
        case "bathe":
          store.spendCoins(couple.id, def.cost);
          next.cleanliness = pet.cleanliness + 26;
          break;
        case "walk":
          next.happiness = pet.happiness + 14;
          next.hunger = pet.hunger - 6;
          next.cleanliness = pet.cleanliness - 8;
          next.followingUserId = req.user!.id;
          break;
        case "follow":
          next.followingUserId = pet.followingUserId === req.user!.id ? null : req.user!.id;
          break;
      }
      store.updatePet(pet.id, next);
    }
    const updated = store.getPet(pet.id);
    res.json({ pet: updated, bootstrap: bootstrapFor(req.user!.id) });
  }),
);
