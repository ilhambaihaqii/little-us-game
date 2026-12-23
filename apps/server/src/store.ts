import crypto from "node:crypto";
import { db, nowIso, transaction } from "./db.js";
import { signedMediaUrl } from "./media.js";
import {
  CHARACTER_OPTIONS,
  DEFAULT_GIFT_CUSTOMIZATION,
  DEFAULT_LOOK,
  DEFAULT_WORLD,
  FISH_CATALOG,
  FLOWER_CATALOG,
  FURNITURE_BY_ID,
  GIFT_CATALOG_SEED,
  PASTEL_COLORS,
  STARTER_FURNITURE,
  buildReminders,
  createEmptyGarden,
  defaultGiftCustomization,
  normalizeCustomization,
} from "@little-us/shared";
import type {
  BootstrapResponse,
  Character,
  CharacterLook,
  Couple,
  CoupleMember,
  EquippedGift,
  FurnitureItem,
  GardenPlot,
  GardenState,
  Gift,
  GiftAsset,
  GiftCatalogItem,
  GiftCustomization,
  GiftEquipment,
  GiftHistoryEntry,
  GiftInput,
  GiftPlacement,
  InventoryItem,
  Memory,
  MemoryAsset,
  MemoryComment,
  MemoryObject,
  MemoryReaction,
  Pet,
  Profile,
  RoomZone,
  WorldConfig,
} from "@little-us/types";

const uid = () => crypto.randomUUID();

function parseJson<T>(raw: unknown, fallback: T): T {
  if (typeof raw !== "string" || !raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

// ── Profiles ─────────────────────────────────────────────────────────────────
export interface ProfileWithSecret extends Profile {
  passwordHash: string;
}

function rowToProfile(row: any): Profile {
  return {
    id: row.id,
    email: row.email,
    displayName: row.display_name,
    avatarColor: row.avatar_color,
    createdAt: row.created_at,
  };
}

export function getProfileById(id: string): Profile | null {
  const row = db.prepare("SELECT * FROM profiles WHERE id = ?").get(id) as any;
  return row ? rowToProfile(row) : null;
}

export function getProfileWithSecretByEmail(email: string): ProfileWithSecret | null {
  const row = db.prepare("SELECT * FROM profiles WHERE lower(email) = lower(?)").get(email) as any;
  if (!row) return null;
  return { ...rowToProfile(row), passwordHash: row.password_hash };
}

export function getProfileWithSecretById(id: string): ProfileWithSecret | null {
  const row = db.prepare("SELECT * FROM profiles WHERE id = ?").get(id) as any;
  if (!row) return null;
  return { ...rowToProfile(row), passwordHash: row.password_hash };
}

export function createProfile(input: { email: string; passwordHash: string; displayName: string; avatarColor?: string }): Profile {
  const id = uid();
  const createdAt = nowIso();
  const color = input.avatarColor || PASTEL_COLORS[Math.floor(Math.random() * 8)];
  db.prepare("INSERT INTO profiles (id, email, password_hash, display_name, avatar_color, created_at) VALUES (?, ?, ?, ?, ?, ?)").run(
    id,
    input.email.trim().toLowerCase(),
    input.passwordHash,
    input.displayName.trim(),
    color,
    createdAt,
  );
  return { id, email: input.email.trim().toLowerCase(), displayName: input.displayName.trim(), avatarColor: color, createdAt };
}

export function updateProfile(userId: string, patch: { displayName?: string; avatarColor?: string }): Profile {
  const current = getProfileById(userId);
  if (!current) throw new HttpError(404, "Profil tidak ditemukan.");
  const displayName = patch.displayName ?? current.displayName;
  const avatarColor = patch.avatarColor ?? current.avatarColor;
  db.prepare("UPDATE profiles SET display_name = ?, avatar_color = ? WHERE id = ?").run(displayName, avatarColor, userId);
  return { ...current, displayName, avatarColor };
}

export class HttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

// ── Couples ──────────────────────────────────────────────────────────────────
function rowToCouple(row: any): Couple {
  return {
    id: row.id,
    name: row.name,
    inviteCode: row.invite_code,
    createdBy: row.created_by,
    coins: row.coins,
    anniversaryDate: row.anniversary_date,
    togetherSince: row.together_since,
    createdAt: row.created_at,
  };
}

export interface Membership {
  coupleId: string;
  userId: string;
  slot: 1 | 2;
  role: "owner" | "partner";
  joinedAt: string;
}

export function getMembership(userId: string): Membership | null {
  const row = db.prepare("SELECT * FROM couple_members WHERE user_id = ?").get(userId) as any;
  if (!row) return null;
  return { coupleId: row.couple_id, userId: row.user_id, slot: row.slot, role: row.role, joinedAt: row.joined_at };
}

export function getCoupleById(coupleId: string): Couple | null {
  const row = db.prepare("SELECT * FROM couples WHERE id = ?").get(coupleId) as any;
  return row ? rowToCouple(row) : null;
}

export function getCoupleByInviteCode(code: string): Couple | null {
  const row = db.prepare("SELECT * FROM couples WHERE upper(invite_code) = upper(?)").get(code.trim()) as any;
  return row ? rowToCouple(row) : null;
}

export function getMembers(coupleId: string): CoupleMember[] {
  const rows = db
    .prepare(
      `SELECT cm.*, p.display_name, p.email, p.avatar_color
       FROM couple_members cm JOIN profiles p ON p.id = cm.user_id
       WHERE cm.couple_id = ? ORDER BY cm.slot ASC`,
    )
    .all(coupleId) as any[];
  return rows.map((r) => ({
    id: r.id,
    coupleId: r.couple_id,
    userId: r.user_id,
    slot: r.slot,
    role: r.role,
    joinedAt: r.joined_at,
    displayName: r.display_name,
    email: r.email,
    avatarColor: r.avatar_color,
  }));
}

function makeInviteCode(): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  for (let attempt = 0; attempt < 30; attempt++) {
    let code = "";
    const bytes = crypto.randomBytes(6);
    for (let i = 0; i < 6; i++) code += alphabet[bytes[i] % alphabet.length];
    const exists = db.prepare("SELECT 1 FROM couples WHERE invite_code = ?").get(code);
    if (!exists) return code;
  }
  return "LOVE" + String(Date.now()).slice(-4);
}

function addMember(coupleId: string, userId: string, slot: 1 | 2, role: "owner" | "partner"): void {
  db.prepare("INSERT INTO couple_members (id, couple_id, user_id, slot, role, joined_at) VALUES (?, ?, ?, ?, ?, ?)").run(uid(), coupleId, userId, slot, role, nowIso());
}

export function createCouple(
  userId: string,
  input: { name?: string; anniversaryDate?: string | null; togetherSince?: string | null },
): Couple {
  if (getMembership(userId)) throw new HttpError(409, "Kamu sudah berada dalam sebuah dunia pasangan.");
  const profile = getProfileById(userId);
  if (!profile) throw new HttpError(404, "Profil tidak ditemukan.");

  return transaction(() => {
    const id = uid();
    const createdAt = nowIso();
    const name = (input.name || "Our Little World").trim();
    const code = makeInviteCode();
    const togetherSince = input.togetherSince || new Date().toISOString().slice(0, 10);
    db.prepare(
      "INSERT INTO couples (id, name, invite_code, created_by, coins, anniversary_date, together_since, created_at) VALUES (?, ?, ?, ?, 600, ?, ?, ?)",
    ).run(id, name, code, userId, input.anniversaryDate || null, togetherSince, createdAt);
    addMember(id, userId, 1, "owner");
    ensureCharacter(profile, id);
    ensureWorld(id);
    // Starter furniture is free and pre-placed with a few different colors.
    const starter: { catalogId: string; x: number; z: number; rot: number; color: string }[] = [
      { catalogId: "sofa_cloud", x: -1.2, z: 2.6, rot: 0, color: "#F8DCE8" },
      { catalogId: "coffee_table", x: 0.8, z: 2.1, rot: 0, color: "#E8C9A8" },
      { catalogId: "rug_heart", x: 0.2, z: 2.2, rot: 0, color: "#F8DCE8" },
      { catalogId: "floor_lamp", x: 2.6, z: 3.4, rot: 0, color: "#FFF0D5" },
    ];
    for (const item of starter) {
      const cat = FURNITURE_BY_ID[item.catalogId];
      if (!cat) continue;
      insertFurniture({
        coupleId: id,
        catalogId: item.catalogId,
        name: cat.name,
        room: cat.roomHint,
        x: item.x,
        y: 0,
        z: item.z,
        rotation: item.rot,
        color: item.color,
        placed: true,
        createdBy: userId,
      });
    }
    addInventory(id, "pet_treat", "treat", 3);
    addInventory(id, "fish_food", "bait", 3);
    return getCoupleById(id)!;
  });
}

export function joinCouple(userId: string, inviteCode: string): Couple {
  const existing = getMembership(userId);
  const couple = getCoupleByInviteCode(inviteCode);
  if (!couple) throw new HttpError(404, "Kode undangan tidak ditemukan. Periksa kembali ya.");
  if (existing) {
    if (existing.coupleId === couple.id) return couple;
    throw new HttpError(409, "Kamu sudah bergabung dengan dunia pasangan lain.");
  }
  const profile = getProfileById(userId);
  if (!profile) throw new HttpError(404, "Profil tidak ditemukan.");
  const members = getMembers(couple.id);
  if (members.length >= 2) throw new HttpError(409, "Dunia ini sudah berisi dua anggota. Tidak bisa bergabung lagi.");

  return transaction(() => {
    addMember(couple.id, userId, 2, "partner");
    ensureCharacter(profile, couple.id);
    return getCoupleById(couple.id)!;
  });
}

export function updateCouple(
  coupleId: string,
  patch: { name?: string; anniversaryDate?: string | null; togetherSince?: string | null },
): Couple {
  const current = getCoupleById(coupleId);
  if (!current) throw new HttpError(404, "Dunia pasangan tidak ditemukan.");
  const next = {
    name: patch.name ?? current.name,
    anniversaryDate: patch.anniversaryDate === undefined ? current.anniversaryDate : patch.anniversaryDate,
    togetherSince: patch.togetherSince === undefined ? current.togetherSince : patch.togetherSince,
  };
  db.prepare("UPDATE couples SET name = ?, anniversary_date = ?, together_since = ? WHERE id = ?").run(
    next.name,
    next.anniversaryDate,
    next.togetherSince,
    coupleId,
  );
  return getCoupleById(coupleId)!;
}

export function regenerateInviteCode(coupleId: string): Couple {
  const code = makeInviteCode();
  db.prepare("UPDATE couples SET invite_code = ? WHERE id = ?").run(code, coupleId);
  return getCoupleById(coupleId)!;
}

export function addCoins(coupleId: string, delta: number): number {
  db.prepare("UPDATE couples SET coins = MAX(0, coins + ?) WHERE id = ?").run(Math.round(delta), coupleId);
  return getCoupleById(coupleId)?.coins ?? 0;
}

/** Atomically spend coins. Throws HttpError(400) when the shared wallet is too low. */
export function spendCoins(coupleId: string, amount: number): number {
  const cost = Math.max(0, Math.round(amount));
  const res = db.prepare("UPDATE couples SET coins = coins - ? WHERE id = ? AND coins >= ?").run(cost, coupleId, cost);
  if (Number(res.changes) === 0) throw new HttpError(400, "Koin kalian belum cukup.");
  return getCoupleById(coupleId)?.coins ?? 0;
}

// ── Characters ───────────────────────────────────────────────────────────────
function pick<T extends string>(options: { value: T }[], value: unknown, fallback: T): T {
  return options.some((o) => o.value === value) ? (value as T) : fallback;
}

function isHex(value: unknown): value is string {
  return typeof value === "string" && /^#[0-9a-fA-F]{6}$/.test(value);
}

/** Sanitize untrusted character look input on the server. */
export function sanitizeLook(input: any, fallback: CharacterLook = DEFAULT_LOOK): CharacterLook {
  return {
    name: typeof input?.name === "string" && input.name.trim() ? input.name.trim().slice(0, 16) : fallback.name,
    modelKind: pick(CHARACTER_OPTIONS.modelKind, input?.modelKind, fallback.modelKind),
    bodyType: pick(CHARACTER_OPTIONS.bodyType, input?.bodyType, fallback.bodyType),
    skinColor: isHex(input?.skinColor) ? input.skinColor : fallback.skinColor,
    eyeShape: pick(CHARACTER_OPTIONS.eyeShape, input?.eyeShape, fallback.eyeShape),
    eyeColor: isHex(input?.eyeColor) ? input.eyeColor : fallback.eyeColor,
    hairStyle: pick(CHARACTER_OPTIONS.hairStyle, input?.hairStyle, fallback.hairStyle),
    hairColor: isHex(input?.hairColor) ? input.hairColor : fallback.hairColor,
    topStyle: pick(CHARACTER_OPTIONS.topStyle, input?.topStyle, fallback.topStyle),
    topColor: isHex(input?.topColor) ? input.topColor : fallback.topColor,
    bottomStyle: pick(CHARACTER_OPTIONS.bottomStyle, input?.bottomStyle, fallback.bottomStyle),
    bottomColor: isHex(input?.bottomColor) ? input.bottomColor : fallback.bottomColor,
    shoesStyle: pick(CHARACTER_OPTIONS.shoesStyle, input?.shoesStyle, fallback.shoesStyle),
    shoesColor: isHex(input?.shoesColor) ? input.shoesColor : fallback.shoesColor,
    accessory: pick(CHARACTER_OPTIONS.accessory, input?.accessory, fallback.accessory),
    expression: pick(CHARACTER_OPTIONS.expression, input?.expression, fallback.expression),
    coupleOutfit: Boolean(input?.coupleOutfit),
    coupleColor: isHex(input?.coupleColor) ? input.coupleColor : fallback.coupleColor,
  };
}

function rowToCharacter(row: any): Character {
  return {
    id: row.id,
    userId: row.user_id,
    coupleId: row.couple_id,
    name: row.name,
    modelKind: row.model_kind === "boy" || row.model_kind === "girl" ? row.model_kind : "classic",
    bodyType: row.body_type,
    skinColor: row.skin_color,
    eyeShape: row.eye_shape,
    eyeColor: row.eye_color,
    hairStyle: row.hair_style,
    hairColor: row.hair_color,
    topStyle: row.top_style,
    topColor: row.top_color,
    bottomStyle: row.bottom_style,
    bottomColor: row.bottom_color,
    shoesStyle: row.shoes_style,
    shoesColor: row.shoes_color,
    accessory: row.accessory,
    expression: row.expression,
    coupleOutfit: Boolean(row.couple_outfit),
    coupleColor: row.couple_color,
    updatedAt: row.updated_at,
  };
}

export function ensureCharacter(profile: Profile, coupleId: string): Character {
  const existing = db.prepare("SELECT * FROM characters WHERE user_id = ?").get(profile.id) as any;
  if (existing) return attachEquipment(rowToCharacter(existing));
  const membership = getMembership(profile.id);
  const isPartner = membership?.slot === 2;
  const look: CharacterLook = {
    ...DEFAULT_LOOK,
    modelKind: isPartner ? "girl" : "boy",
    name: profile.displayName.split(/\s+/)[0].slice(0, 16) || "Aku",
    hairStyle: isPartner ? "long" : "short",
    topStyle: isPartner ? "cardigan" : "hoodie",
    topColor: isPartner ? "#E8DDF8" : "#F8DCE8",
    bottomColor: isPartner ? "#F8DCE8" : "#E8DDF8",
    hairColor: isPartner ? "#8A5A3C" : "#3B2B2B",
  };
  insertCharacter(profile.id, coupleId, look);
  return getCharacter(profile.id)!;
}

function insertCharacter(userId: string, coupleId: string, look: CharacterLook): void {
  db.prepare(
    `INSERT INTO characters (id, user_id, couple_id, name, model_kind, body_type, skin_color, eye_shape, eye_color, hair_style, hair_color,
      top_style, top_color, bottom_style, bottom_color, shoes_style, shoes_color, accessory, expression, couple_outfit, couple_color, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    uid(), userId, coupleId, look.name, look.modelKind, look.bodyType, look.skinColor, look.eyeShape, look.eyeColor, look.hairStyle, look.hairColor,
    look.topStyle, look.topColor, look.bottomStyle, look.bottomColor, look.shoesStyle, look.shoesColor, look.accessory, look.expression,
    look.coupleOutfit ? 1 : 0, look.coupleColor, nowIso(),
  );
}

function attachEquipment(character: Character): Character {
  return { ...character, equipped: getEquippedGiftsForUser(character.userId) };
}

export function getCharacter(userId: string): Character | null {
  const row = db.prepare("SELECT * FROM characters WHERE user_id = ?").get(userId) as any;
  return row ? attachEquipment(rowToCharacter(row)) : null;
}

export function updateCharacter(userId: string, coupleId: string, input: any): Character {
  const current = getCharacter(userId);
  const look = sanitizeLook(input, current ? { ...current } : DEFAULT_LOOK);
  if (current) {
    db.prepare(
      `UPDATE characters SET name = ?, model_kind = ?, body_type = ?, skin_color = ?, eye_shape = ?, eye_color = ?, hair_style = ?, hair_color = ?,
       top_style = ?, top_color = ?, bottom_style = ?, bottom_color = ?, shoes_style = ?, shoes_color = ?, accessory = ?, expression = ?,
       couple_outfit = ?, couple_color = ?, updated_at = ? WHERE user_id = ?`,
    ).run(
      look.name, look.modelKind, look.bodyType, look.skinColor, look.eyeShape, look.eyeColor, look.hairStyle, look.hairColor,
      look.topStyle, look.topColor, look.bottomStyle, look.bottomColor, look.shoesStyle, look.shoesColor, look.accessory, look.expression,
      look.coupleOutfit ? 1 : 0, look.coupleColor, nowIso(), userId,
    );
  } else {
    insertCharacter(userId, coupleId, look);
  }
  return getCharacter(userId)!;
}

export function getEquippedGiftsForUser(userId: string): EquippedGift[] {
  const rows = db
    .prepare(
      `SELECT ge.gift_id, ge.slot, g.name, g.catalog_id, gc.color, gc.accessory
       FROM gift_equipment ge
       JOIN gifts g ON g.id = ge.gift_id
       LEFT JOIN gift_customizations gc ON gc.gift_id = g.id
       WHERE ge.user_id = ? ORDER BY ge.created_at ASC`,
    )
    .all(userId) as any[];
  return rows.map((r) => {
    const cat = GIFT_CATALOG_BY_ID[r.catalog_id];
    const custom = normalizeCustomization({ color: r.color, accessory: r.accessory }, cat);
    return {
      giftId: r.gift_id,
      name: r.name,
      modelType: cat?.modelType ?? "keychain",
      color: custom.color,
      accessory: custom.accessory,
      slot: r.slot,
    };
  });
}

const GIFT_CATALOG_BY_ID: Record<string, GiftCatalogItem> = Object.fromEntries(GIFT_CATALOG_SEED.map((g) => [g.id, g]));

// ── World ────────────────────────────────────────────────────────────────────
function rowToWorld(row: any): WorldConfig {
  return {
    id: row.id,
    coupleId: row.couple_id,
    name: row.name,
    theme: row.theme,
    weather: row.weather,
    floorColor: row.floor_color,
    wallColor: row.wall_color,
    gardenStyle: row.garden_style,
    updatedAt: row.updated_at,
  };
}

export function ensureWorld(coupleId: string): WorldConfig {
  const existing = db.prepare("SELECT * FROM worlds WHERE couple_id = ?").get(coupleId) as any;
  if (existing) return rowToWorld(existing);
  db.prepare(
    "INSERT INTO worlds (id, couple_id, name, theme, weather, floor_color, wall_color, garden_style, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
  ).run(uid(), coupleId, DEFAULT_WORLD.name, DEFAULT_WORLD.theme, DEFAULT_WORLD.weather, DEFAULT_WORLD.floorColor, DEFAULT_WORLD.wallColor, DEFAULT_WORLD.gardenStyle, nowIso());
  return getWorld(coupleId)!;
}

export function getWorld(coupleId: string): WorldConfig | null {
  const row = db.prepare("SELECT * FROM worlds WHERE couple_id = ?").get(coupleId) as any;
  return row ? rowToWorld(row) : null;
}

export function updateWorld(coupleId: string, patch: Partial<Omit<WorldConfig, "id" | "coupleId" | "updatedAt">>): WorldConfig {
  const current = ensureWorld(coupleId);
  const merged = {
    name: (patch.name ?? current.name).slice(0, 32) || current.name,
    theme: ["sakura", "lavender", "mint", "sunset"].includes(patch.theme as string) ? patch.theme! : current.theme,
    weather: ["sunny", "cloudy", "petals", "stars"].includes(patch.weather as string) ? patch.weather! : current.weather,
    floorColor: isHex(patch.floorColor) ? patch.floorColor! : current.floorColor,
    wallColor: isHex(patch.wallColor) ? patch.wallColor! : current.wallColor,
    gardenStyle: ["classic", "wild", "zen"].includes(patch.gardenStyle as string) ? patch.gardenStyle! : current.gardenStyle,
  };
  db.prepare("UPDATE worlds SET name = ?, theme = ?, weather = ?, floor_color = ?, wall_color = ?, garden_style = ?, updated_at = ? WHERE couple_id = ?").run(
    merged.name, merged.theme, merged.weather, merged.floorColor, merged.wallColor, merged.gardenStyle, nowIso(), coupleId,
  );
  return getWorld(coupleId)!;
}

// ── Furniture ────────────────────────────────────────────────────────────────
function rowToFurniture(row: any): FurnitureItem {
  return {
    id: row.id,
    coupleId: row.couple_id,
    catalogId: row.catalog_id,
    name: row.name,
    room: row.room,
    x: row.x,
    y: row.y,
    z: row.z,
    rotation: row.rotation,
    color: row.color,
    placed: Boolean(row.placed),
    createdBy: row.created_by,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function listFurniture(coupleId: string): FurnitureItem[] {
  return (db.prepare("SELECT * FROM furniture WHERE couple_id = ? ORDER BY created_at ASC").all(coupleId) as any[]).map(rowToFurniture);
}

export function getFurniture(id: string): FurnitureItem | null {
  const row = db.prepare("SELECT * FROM furniture WHERE id = ?").get(id) as any;
  return row ? rowToFurniture(row) : null;
}

export function insertFurniture(input: {
  id?: string;
  coupleId: string;
  catalogId: string;
  name: string;
  room: RoomZone;
  x: number;
  y: number;
  z: number;
  rotation: number;
  color: string;
  placed: boolean;
  createdBy: string;
}): FurnitureItem {
  const id = input.id || uid();
  const now = nowIso();
  db.prepare(
    `INSERT INTO furniture (id, couple_id, catalog_id, name, room, x, y, z, rotation, color, placed, created_by, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(id, input.coupleId, input.catalogId, input.name, input.room, input.x, input.y, input.z, input.rotation, input.color, input.placed ? 1 : 0, input.createdBy, now, now);
  return getFurniture(id)!;
}

export function updateFurniture(
  id: string,
  patch: Partial<Pick<FurnitureItem, "room" | "x" | "y" | "z" | "rotation" | "color" | "placed" | "name">>,
): FurnitureItem | null {
  const current = getFurniture(id);
  if (!current) return null;
  db.prepare("UPDATE furniture SET room = ?, x = ?, y = ?, z = ?, rotation = ?, color = ?, placed = ?, name = ?, updated_at = ? WHERE id = ?").run(
    patch.room ?? current.room,
    patch.x ?? current.x,
    patch.y ?? current.y,
    patch.z ?? current.z,
    patch.rotation ?? current.rotation,
    patch.color ?? current.color,
    (patch.placed ?? current.placed) ? 1 : 0,
    patch.name ?? current.name,
    nowIso(),
    id,
  );
  return getFurniture(id);
}

export function deleteFurniture(id: string): void {
  db.prepare("DELETE FROM furniture WHERE id = ?").run(id);
}

// ── Pets ─────────────────────────────────────────────────────────────────────
function rowToPet(row: any): Pet {
  return {
    id: row.id,
    coupleId: row.couple_id,
    species: row.species,
    name: row.name,
    color: row.color,
    accessory: row.accessory,
    hunger: row.hunger,
    happiness: row.happiness,
    cleanliness: row.cleanliness,
    room: row.room,
    x: row.x,
    z: row.z,
    followingUserId: row.following_user_id,
    lastInteractionAt: row.last_interaction_at,
    createdBy: row.created_by,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function listPets(coupleId: string): Pet[] {
  return (db.prepare("SELECT * FROM pets WHERE couple_id = ? ORDER BY created_at ASC").all(coupleId) as any[]).map(rowToPet);
}

export function getPet(id: string): Pet | null {
  const row = db.prepare("SELECT * FROM pets WHERE id = ?").get(id) as any;
  return row ? rowToPet(row) : null;
}

export function insertPet(input: {
  coupleId: string;
  species: Pet["species"];
  name: string;
  color: string;
  accessory: Pet["accessory"];
  createdBy: string;
  x?: number;
  z?: number;
  room?: RoomZone;
}): Pet {
  const id = uid();
  const now = nowIso();
  db.prepare(
    `INSERT INTO pets (id, couple_id, species, name, color, accessory, hunger, happiness, cleanliness, room, x, z, following_user_id, last_interaction_at, created_by, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, 78, 82, 85, ?, ?, ?, NULL, NULL, ?, ?, ?)`,
  ).run(id, input.coupleId, input.species, input.name, input.color, input.accessory, input.room || "living", input.x ?? 2.2, input.z ?? 1.4, input.createdBy, now, now);
  return getPet(id)!;
}

export function updatePet(id: string, patch: Partial<Omit<Pet, "id" | "coupleId" | "createdBy" | "createdAt">>): Pet | null {
  const current = getPet(id);
  if (!current) return null;
  const clampStat = (v: number | undefined, fallback: number) => Math.max(0, Math.min(100, Math.round(v ?? fallback)));
  db.prepare(
    `UPDATE pets SET species = ?, name = ?, color = ?, accessory = ?, hunger = ?, happiness = ?, cleanliness = ?, room = ?, x = ?, z = ?,
     following_user_id = ?, last_interaction_at = ?, updated_at = ? WHERE id = ?`,
  ).run(
    patch.species ?? current.species,
    patch.name ?? current.name,
    patch.color ?? current.color,
    patch.accessory ?? current.accessory,
    clampStat(patch.hunger, current.hunger),
    clampStat(patch.happiness, current.happiness),
    clampStat(patch.cleanliness, current.cleanliness),
    patch.room ?? current.room,
    patch.x ?? current.x,
    patch.z ?? current.z,
    patch.followingUserId === undefined ? current.followingUserId : patch.followingUserId,
    patch.lastInteractionAt === undefined ? current.lastInteractionAt : patch.lastInteractionAt,
    nowIso(),
    id,
  );
  return getPet(id);
}

// ── Inventory ────────────────────────────────────────────────────────────────
function rowToInventory(row: any): InventoryItem {
  return { id: row.id, coupleId: row.couple_id, itemType: row.item_type, itemKey: row.item_key, quantity: row.quantity, updatedAt: row.updated_at };
}

export function listInventory(coupleId: string): InventoryItem[] {
  return (db.prepare("SELECT * FROM inventory WHERE couple_id = ? ORDER BY item_type, item_key").all(coupleId) as any[]).map(rowToInventory);
}

export function getInventoryQuantity(coupleId: string, itemType: string, itemKey: string): number {
  const row = db.prepare("SELECT quantity FROM inventory WHERE couple_id = ? AND item_type = ? AND item_key = ?").get(coupleId, itemType, itemKey) as any;
  return row?.quantity ?? 0;
}

export function addInventory(coupleId: string, itemType: InventoryItem["itemType"], itemKey: string, delta: number): number {
  const existing = db.prepare("SELECT id, quantity FROM inventory WHERE couple_id = ? AND item_type = ? AND item_key = ?").get(coupleId, itemType, itemKey) as any;
  const next = Math.max(0, (existing?.quantity ?? 0) + Math.round(delta));
  if (existing) {
    db.prepare("UPDATE inventory SET quantity = ?, updated_at = ? WHERE id = ?").run(next, nowIso(), existing.id);
  } else {
    db.prepare("INSERT INTO inventory (id, couple_id, item_type, item_key, quantity, updated_at) VALUES (?, ?, ?, ?, ?, ?)").run(uid(), coupleId, itemType, itemKey, next, nowIso());
  }
  return next;
}

// ── Garden plots (persistent shared garden) ─────────────────────────────────
export function getGardenState(coupleId: string): GardenState {
  const garden = createEmptyGarden();
  const rows = db.prepare("SELECT * FROM garden_plots WHERE couple_id = ? ORDER BY plot_id ASC").all(coupleId) as any[];
  for (const row of rows) {
    const plot = garden.plots.find((p) => p.id === row.plot_id);
    if (!plot) continue;
    const flower = FLOWER_CATALOG.find((f) => f.key === row.flower_key);
    plot.stage = row.stage;
    plot.flowerKey = row.flower_key;
    plot.flowerName = flower?.name ?? null;
    plot.flowerEmoji = flower?.emoji ?? null;
    plot.plantedBy = row.planted_by;
    plot.plantedAt = row.planted_at;
    plot.readyAt = row.ready_at;
    plot.wateredBy = parseJson<string[]>(row.watered_by, []);
  }
  return garden;
}

export function saveGardenPlot(coupleId: string, plot: GardenPlot): void {
  db.prepare(
    `INSERT INTO garden_plots (couple_id, plot_id, stage, flower_key, planted_by, planted_at, ready_at, watered_by, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(couple_id, plot_id) DO UPDATE SET stage = excluded.stage, flower_key = excluded.flower_key, planted_by = excluded.planted_by,
       planted_at = excluded.planted_at, ready_at = excluded.ready_at, watered_by = excluded.watered_by, updated_at = excluded.updated_at`,
  ).run(coupleId, plot.id, plot.stage, plot.flowerKey, plot.plantedBy, plot.plantedAt, plot.readyAt, JSON.stringify(plot.wateredBy), nowIso());
}

// ── Memories ─────────────────────────────────────────────────────────────────
function getMemoryAssets(memoryId: string): MemoryAsset[] {
  const rows = db.prepare("SELECT * FROM memory_assets WHERE memory_id = ? ORDER BY created_at ASC").all(memoryId) as any[];
  return rows.map((r) => ({
    id: r.id,
    memoryId: r.memory_id,
    coupleId: r.couple_id,
    kind: r.kind,
    storagePath: r.storage_path,
    mimeType: r.mime_type,
    fileName: r.file_name,
    sizeBytes: r.size_bytes,
    durationSeconds: r.duration_seconds,
    url: signedMediaUrl("memory", r.id),
    createdAt: r.created_at,
  }));
}

function getMemoryComments(memoryId: string): MemoryComment[] {
  const rows = db
    .prepare("SELECT mc.*, p.display_name FROM memory_comments mc LEFT JOIN profiles p ON p.id = mc.author_id WHERE mc.memory_id = ? ORDER BY mc.created_at ASC")
    .all(memoryId) as any[];
  return rows.map((r) => ({ id: r.id, memoryId: r.memory_id, coupleId: r.couple_id, authorId: r.author_id, authorName: r.display_name || "Kamu", body: r.body, createdAt: r.created_at }));
}

function getMemoryReactions(memoryId: string): MemoryReaction[] {
  return (db.prepare("SELECT * FROM memory_reactions WHERE memory_id = ? ORDER BY created_at ASC").all(memoryId) as any[]).map((r) => ({
    id: r.id, memoryId: r.memory_id, coupleId: r.couple_id, userId: r.user_id, emoji: r.emoji, createdAt: r.created_at,
  }));
}

function rowToMemory(row: any, withRelations = true): Memory {
  const author = getProfileById(row.created_by);
  const base: Memory = {
    id: row.id,
    coupleId: row.couple_id,
    title: row.title,
    description: row.description,
    personalMessage: row.personal_message,
    eventDate: row.event_date,
    location: row.location,
    category: row.category,
    mood: row.mood,
    createdBy: row.created_by,
    authorName: author?.displayName,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    assets: [],
    comments: [],
    reactions: [],
  };
  if (withRelations) {
    base.assets = getMemoryAssets(row.id);
    base.comments = getMemoryComments(row.id);
    base.reactions = getMemoryReactions(row.id);
  }
  return base;
}

export function listMemories(coupleId: string): Memory[] {
  const rows = db.prepare("SELECT * FROM memories WHERE couple_id = ? ORDER BY event_date DESC, created_at DESC").all(coupleId) as any[];
  return rows.map((r) => rowToMemory(r));
}

export function getMemory(id: string): Memory | null {
  const row = db.prepare("SELECT * FROM memories WHERE id = ?").get(id) as any;
  return row ? rowToMemory(row) : null;
}

export function createMemory(
  coupleId: string,
  createdBy: string,
  input: { title: string; description?: string; personalMessage?: string; eventDate: string; location?: string; category: string; mood?: string },
): Memory {
  const id = uid();
  const now = nowIso();
  db.prepare(
    `INSERT INTO memories (id, couple_id, title, description, personal_message, event_date, location, category, mood, created_by, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(id, coupleId, input.title, input.description || "", input.personalMessage || "", input.eventDate, input.location || "", input.category, input.mood || "🥰", createdBy, now, now);
  return getMemory(id)!;
}

export function updateMemory(
  id: string,
  patch: Partial<{ title: string; description: string; personalMessage: string; eventDate: string; location: string; category: string; mood: string }>,
): Memory | null {
  const current = getMemory(id);
  if (!current) return null;
  db.prepare(
    "UPDATE memories SET title = ?, description = ?, personal_message = ?, event_date = ?, location = ?, category = ?, mood = ?, updated_at = ? WHERE id = ?",
  ).run(
    patch.title ?? current.title,
    patch.description ?? current.description,
    patch.personalMessage ?? current.personalMessage,
    patch.eventDate ?? current.eventDate,
    patch.location ?? current.location,
    patch.category ?? current.category,
    patch.mood ?? current.mood,
    nowIso(),
    id,
  );
  return getMemory(id);
}

export function deleteMemory(id: string): void {
  db.prepare("DELETE FROM memories WHERE id = ?").run(id);
}

export function addMemoryAsset(input: {
  memoryId: string;
  coupleId: string;
  kind: MemoryAsset["kind"];
  storagePath: string;
  mimeType: string;
  fileName: string;
  sizeBytes: number;
  durationSeconds?: number | null;
}): MemoryAsset {
  const id = uid();
  db.prepare(
    "INSERT INTO memory_assets (id, memory_id, couple_id, kind, storage_path, mime_type, file_name, size_bytes, duration_seconds, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
  ).run(id, input.memoryId, input.coupleId, input.kind, input.storagePath, input.mimeType, input.fileName, input.sizeBytes, input.durationSeconds ?? null, nowIso());
  return { id, ...input, durationSeconds: input.durationSeconds ?? null, url: signedMediaUrl("memory", id), createdAt: nowIso() };
}

export function getMemoryAsset(id: string): (MemoryAsset & { storagePath: string }) | null {
  const r = db.prepare("SELECT * FROM memory_assets WHERE id = ?").get(id) as any;
  if (!r) return null;
  return {
    id: r.id, memoryId: r.memory_id, coupleId: r.couple_id, kind: r.kind, storagePath: r.storage_path, mimeType: r.mime_type,
    fileName: r.file_name, sizeBytes: r.size_bytes, durationSeconds: r.duration_seconds, url: signedMediaUrl("memory", r.id), createdAt: r.created_at,
  };
}

export function deleteMemoryAsset(id: string): void {
  db.prepare("DELETE FROM memory_assets WHERE id = ?").run(id);
}

export function addMemoryComment(memoryId: string, coupleId: string, authorId: string, body: string): MemoryComment {
  const id = uid();
  const now = nowIso();
  db.prepare("INSERT INTO memory_comments (id, memory_id, couple_id, author_id, body, created_at) VALUES (?, ?, ?, ?, ?, ?)").run(id, memoryId, coupleId, authorId, body, now);
  return { id, memoryId, coupleId, authorId, body, createdAt: now, authorName: getProfileById(authorId)?.displayName };
}

/** Toggle a reaction. One emoji per user per memory. Returns the reactions list. */
export function toggleMemoryReaction(memoryId: string, coupleId: string, userId: string, emoji: string): MemoryReaction[] {
  const existing = db.prepare("SELECT * FROM memory_reactions WHERE memory_id = ? AND user_id = ?").get(memoryId, userId) as any;
  if (existing && existing.emoji === emoji) {
    db.prepare("DELETE FROM memory_reactions WHERE id = ?").run(existing.id);
  } else if (existing) {
    db.prepare("UPDATE memory_reactions SET emoji = ?, created_at = ? WHERE id = ?").run(emoji, nowIso(), existing.id);
  } else {
    db.prepare("INSERT INTO memory_reactions (id, memory_id, couple_id, user_id, emoji, created_at) VALUES (?, ?, ?, ?, ?, ?)").run(uid(), memoryId, coupleId, userId, emoji, nowIso());
  }
  return getMemoryReactions(memoryId);
}

// ── Memory objects ───────────────────────────────────────────────────────────
function rowToMemoryObject(r: any): MemoryObject {
  return {
    id: r.id, coupleId: r.couple_id, memoryId: r.memory_id, objectType: r.object_type, zone: r.zone, x: r.x, y: r.y, z: r.z,
    rotation: r.rotation, scale: r.scale, label: r.label, createdAt: r.created_at,
  };
}

export function listMemoryObjects(coupleId: string): MemoryObject[] {
  return (db.prepare("SELECT * FROM memory_objects WHERE couple_id = ? ORDER BY created_at ASC").all(coupleId) as any[]).map(rowToMemoryObject);
}

export function getMemoryObject(id: string): MemoryObject | null {
  const row = db.prepare("SELECT * FROM memory_objects WHERE id = ?").get(id) as any;
  return row ? rowToMemoryObject(row) : null;
}

export function insertMemoryObject(input: Omit<MemoryObject, "id" | "createdAt"> & { id?: string }): MemoryObject {
  const id = input.id || uid();
  db.prepare(
    "INSERT INTO memory_objects (id, couple_id, memory_id, object_type, zone, x, y, z, rotation, scale, label, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
  ).run(id, input.coupleId, input.memoryId, input.objectType, input.zone, input.x, input.y, input.z, input.rotation, input.scale, input.label, nowIso());
  return getMemoryObject(id)!;
}

export function updateMemoryObject(id: string, patch: Partial<Pick<MemoryObject, "x" | "y" | "z" | "rotation" | "scale" | "label">>): MemoryObject | null {
  const current = getMemoryObject(id);
  if (!current) return null;
  db.prepare("UPDATE memory_objects SET x = ?, y = ?, z = ?, rotation = ?, scale = ?, label = ? WHERE id = ?").run(
    patch.x ?? current.x, patch.y ?? current.y, patch.z ?? current.z, patch.rotation ?? current.rotation, patch.scale ?? current.scale, patch.label ?? current.label, id,
  );
  return getMemoryObject(id);
}

export function deleteMemoryObject(id: string): void {
  db.prepare("DELETE FROM memory_objects WHERE id = ?").run(id);
}

// ── Gift catalog ─────────────────────────────────────────────────────────────
export function seedGiftCatalog(): void {
  const stmt = db.prepare(
    `INSERT INTO gift_catalog (id, slug, name, category, model_type, description, base_colors, accessories, default_accessory, default_color, wearable_slot, rarity, is_active)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
     ON CONFLICT(id) DO UPDATE SET slug = excluded.slug, name = excluded.name, category = excluded.category, model_type = excluded.model_type,
       description = excluded.description, base_colors = excluded.base_colors, accessories = excluded.accessories,
       default_accessory = excluded.default_accessory, default_color = excluded.default_color, wearable_slot = excluded.wearable_slot, rarity = excluded.rarity, is_active = 1`,
  );
  for (const g of GIFT_CATALOG_SEED) {
    stmt.run(g.id, g.slug, g.name, g.category, g.modelType, g.description, JSON.stringify(g.baseColors), JSON.stringify(g.accessories), g.defaultAccessory, g.defaultColor, g.wearableSlot, g.rarity);
  }
}

export function listGiftCatalog(): GiftCatalogItem[] {
  const rows = db.prepare("SELECT * FROM gift_catalog WHERE is_active = 1 ORDER BY category DESC, name ASC").all() as any[];
  return rows.map((r) => ({
    id: r.id, slug: r.slug, name: r.name, category: r.category, modelType: r.model_type, description: r.description,
    baseColors: parseJson<string[]>(r.base_colors, []), accessories: parseJson<string[]>(r.accessories, []),
    defaultAccessory: r.default_accessory, defaultColor: r.default_color, wearableSlot: r.wearable_slot, rarity: r.rarity,
  }));
}

export function getGiftCatalogItem(id: string): GiftCatalogItem | null {
  return listGiftCatalog().find((g) => g.id === id) ?? null;
}

// ── Gifts ────────────────────────────────────────────────────────────────────
function getGiftAssets(giftId: string): GiftAsset[] {
  return (db.prepare("SELECT * FROM gift_assets WHERE gift_id = ? ORDER BY created_at ASC").all(giftId) as any[]).map((r) => ({
    id: r.id, giftId: r.gift_id, coupleId: r.couple_id, storagePath: r.storage_path, mimeType: r.mime_type, fileName: r.file_name,
    sizeBytes: r.size_bytes, url: signedMediaUrl("gift", r.id), createdAt: r.created_at,
  }));
}

function getGiftCustomization(giftId: string, catalogId?: string): GiftCustomization {
  const row = db.prepare("SELECT * FROM gift_customizations WHERE gift_id = ?").get(giftId) as any;
  const base = GIFT_CATALOG_SEED.find((g) => g.id === catalogId);
  const custom = normalizeCustomization(
    row ? { color: row.color, accessory: row.accessory, ribbonColor: row.ribbon_color, charm: row.charm, engraving: row.engraving, scale: row.scale } : defaultGiftCustomization(catalogId || "teddy"),
    base,
  );
  return { giftId, ...custom };
}

function getGiftPlacements(giftId: string): GiftPlacement[] {
  return (db.prepare("SELECT * FROM gift_placements WHERE gift_id = ? ORDER BY created_at ASC").all(giftId) as any[]).map(rowToGiftPlacement);
}

function rowToGiftPlacement(r: any): GiftPlacement {
  return { id: r.id, giftId: r.gift_id, coupleId: r.couple_id, room: r.room, x: r.x, y: r.y, z: r.z, rotation: r.rotation, createdAt: r.created_at };
}

function getGiftEquipment(giftId: string): GiftEquipment | null {
  const r = db.prepare("SELECT * FROM gift_equipment WHERE gift_id = ?").get(giftId) as any;
  if (!r) return null;
  return { id: r.id, giftId: r.gift_id, coupleId: r.couple_id, userId: r.user_id, slot: r.slot, createdAt: r.created_at };
}

function rowToGift(row: any): Gift {
  const catalog = GIFT_CATALOG_SEED.find((g) => g.id === row.catalog_id);
  const giver = getProfileById(row.giver_id);
  const receiver = getProfileById(row.receiver_id);
  return {
    id: row.id,
    coupleId: row.couple_id,
    catalogId: row.catalog_id,
    catalogSlug: catalog?.slug,
    catalogName: catalog?.name,
    category: catalog?.category,
    modelType: catalog?.modelType,
    name: row.name,
    givenDate: row.given_date,
    giverId: row.giver_id,
    receiverId: row.receiver_id,
    giverName: giver?.displayName,
    receiverName: receiver?.displayName,
    message: row.message,
    story: row.story,
    createdBy: row.created_by,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    assets: getGiftAssets(row.id),
    customization: getGiftCustomization(row.id, row.catalog_id),
    placements: getGiftPlacements(row.id),
    equipment: getGiftEquipment(row.id),
  };
}

export function listGifts(coupleId: string): Gift[] {
  return (db.prepare("SELECT * FROM gifts WHERE couple_id = ? ORDER BY given_date DESC, created_at DESC").all(coupleId) as any[]).map(rowToGift);
}

export function getGift(id: string): Gift | null {
  const row = db.prepare("SELECT * FROM gifts WHERE id = ?").get(id) as any;
  return row ? rowToGift(row) : null;
}

export function addGiftHistory(giftId: string, coupleId: string, actorId: string, action: string, details = ""): void {
  db.prepare("INSERT INTO gift_history (id, gift_id, couple_id, actor_id, action, details, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)").run(uid(), giftId, coupleId, actorId, action, details, nowIso());
}

export function listGiftHistory(coupleId: string): GiftHistoryEntry[] {
  const rows = db
    .prepare("SELECT gh.*, p.display_name, g.name AS gift_name FROM gift_history gh LEFT JOIN profiles p ON p.id = gh.actor_id LEFT JOIN gifts g ON g.id = gh.gift_id WHERE gh.couple_id = ? ORDER BY gh.created_at DESC LIMIT 100")
    .all(coupleId) as any[];
  return rows.map((r) => ({ id: r.id, giftId: r.gift_id, coupleId: r.couple_id, actorId: r.actor_id, actorName: r.display_name, action: r.action, details: r.details || r.gift_name || "", createdAt: r.created_at }));
}

export function createGift(coupleId: string, actorId: string, input: GiftInput): Gift {
  const catalog = getGiftCatalogItem(input.catalogId);
  if (!catalog) throw new HttpError(400, "Model hadiah tidak ditemukan di katalog.");
  const members = getMembers(coupleId);
  if (!members.some((m) => m.userId === input.giverId) || !members.some((m) => m.userId === input.receiverId)) {
    throw new HttpError(400, "Pemberi dan penerima harus anggota dunia ini.");
  }
  const id = uid();
  const now = nowIso();
  const custom = normalizeCustomization(input.customization, catalog);
  transaction(() => {
    db.prepare("INSERT INTO gifts (id, couple_id, catalog_id, name, given_date, giver_id, receiver_id, message, story, created_by, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)").run(
      id, coupleId, input.catalogId, input.name.trim().slice(0, 60), input.givenDate, input.giverId, input.receiverId, (input.message || "").slice(0, 500), (input.story || "").slice(0, 2000), actorId, now, now,
    );
    db.prepare("INSERT INTO gift_customizations (gift_id, color, accessory, ribbon_color, charm, engraving, scale) VALUES (?, ?, ?, ?, ?, ?, ?)").run(
      id, custom.color, custom.accessory, custom.ribbonColor, custom.charm || null, custom.engraving || null, custom.scale,
    );
    addGiftHistory(id, coupleId, actorId, "created", input.name.trim());
  });
  return getGift(id)!;
}

export function updateGift(
  id: string,
  actorId: string,
  patch: Partial<Pick<Gift, "name" | "givenDate" | "giverId" | "receiverId" | "message" | "story">>,
): Gift | null {
  const current = getGift(id);
  if (!current) return null;
  db.prepare("UPDATE gifts SET name = ?, given_date = ?, giver_id = ?, receiver_id = ?, message = ?, story = ?, updated_at = ? WHERE id = ?").run(
    (patch.name ?? current.name).trim().slice(0, 60), patch.givenDate ?? current.givenDate, patch.giverId ?? current.giverId, patch.receiverId ?? current.receiverId,
    (patch.message ?? current.message).slice(0, 500), (patch.story ?? current.story).slice(0, 2000), nowIso(), id,
  );
  addGiftHistory(id, current.coupleId, actorId, "edited", current.name);
  return getGift(id);
}

export function customizeGift(id: string, actorId: string, customInput: Partial<GiftCustomization>): Gift | null {
  const current = getGift(id);
  if (!current) return null;
  const catalog = getGiftCatalogItem(current.catalogId);
  if (!catalog) throw new HttpError(400, "Katalog hadiah tidak valid.");
  const allowedColors = catalog.baseColors;
  const current0 = current.customization;
  const merged = normalizeCustomization(
    {
      color: customInput.color !== undefined ? (allowedColors.includes(customInput.color) ? customInput.color : (isHex(customInput.color) ? customInput.color : current0.color)) : current0.color,
      accessory: customInput.accessory !== undefined && catalog.accessories.includes(customInput.accessory) ? customInput.accessory : current0.accessory,
      ribbonColor: customInput.ribbonColor !== undefined && isHex(customInput.ribbonColor) ? customInput.ribbonColor : current0.ribbonColor,
      charm: customInput.charm !== undefined ? String(customInput.charm).slice(0, 24) : current0.charm,
      engraving: customInput.engraving !== undefined ? String(customInput.engraving).slice(0, 40) : current0.engraving,
      scale: customInput.scale !== undefined ? Math.max(0.75, Math.min(1.35, Number(customInput.scale) || 1)) : current0.scale,
    },
    catalog,
  );
  db.prepare(
    `INSERT INTO gift_customizations (gift_id, color, accessory, ribbon_color, charm, engraving, scale) VALUES (?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(gift_id) DO UPDATE SET color = excluded.color, accessory = excluded.accessory, ribbon_color = excluded.ribbon_color, charm = excluded.charm, engraving = excluded.engraving, scale = excluded.scale`,
  ).run(id, merged.color, merged.accessory, merged.ribbonColor, merged.charm || null, merged.engraving || null, merged.scale);
  db.prepare("UPDATE gifts SET updated_at = ? WHERE id = ?").run(nowIso(), id);
  addGiftHistory(id, current.coupleId, actorId, "customized", current.name);
  return getGift(id);
}

export function addGiftAsset(input: { giftId: string; coupleId: string; storagePath: string; mimeType: string; fileName: string; sizeBytes: number }): GiftAsset {
  const id = uid();
  const now = nowIso();
  db.prepare("INSERT INTO gift_assets (id, gift_id, couple_id, storage_path, mime_type, file_name, size_bytes, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)").run(id, input.giftId, input.coupleId, input.storagePath, input.mimeType, input.fileName, input.sizeBytes, now);
  return { id, ...input, url: signedMediaUrl("gift", id), createdAt: now };
}

export function getGiftAsset(id: string): (GiftAsset & { storagePath: string }) | null {
  const r = db.prepare("SELECT * FROM gift_assets WHERE id = ?").get(id) as any;
  if (!r) return null;
  return { id: r.id, giftId: r.gift_id, coupleId: r.couple_id, storagePath: r.storage_path, mimeType: r.mime_type, fileName: r.file_name, sizeBytes: r.size_bytes, url: signedMediaUrl("gift", r.id), createdAt: r.created_at };
}

export function deleteGiftAsset(id: string): void {
  db.prepare("DELETE FROM gift_assets WHERE id = ?").run(id);
}

export function addGiftPlacement(input: { giftId: string; coupleId: string; room: RoomZone; x: number; y: number; z: number; rotation: number; actorId?: string }, id?: string): GiftPlacement {
  const pid = id || uid();
  const now = nowIso();
  db.prepare("INSERT INTO gift_placements (id, gift_id, couple_id, room, x, y, z, rotation, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)").run(pid, input.giftId, input.coupleId, input.room, input.x, input.y, input.z, input.rotation, now);
  if (input.actorId) {
    const gift = getGift(input.giftId);
    addGiftHistory(input.giftId, input.coupleId, input.actorId, "placed", `${gift?.name || ""} · ${input.room}`);
  }
  return getGiftPlacement(pid)!;
}

export function getGiftPlacement(id: string): GiftPlacement | null {
  const r = db.prepare("SELECT * FROM gift_placements WHERE id = ?").get(id) as any;
  return r ? rowToGiftPlacement(r) : null;
}

export function deleteGiftPlacement(id: string, actorId?: string): void {
  const p = getGiftPlacement(id);
  db.prepare("DELETE FROM gift_placements WHERE id = ?").run(id);
  if (p && actorId) {
    const gift = getGift(p.giftId);
    addGiftHistory(p.giftId, p.coupleId, actorId, "unplaced", gift?.name || "");
  }
}

export function equipGift(giftId: string, actorId: string): GiftEquipment {
  const gift = getGift(giftId);
  if (!gift) throw new HttpError(404, "Hadiah tidak ditemukan.");
  const catalog = getGiftCatalogItem(gift.catalogId);
  if (!catalog || catalog.category !== "wearable" || !catalog.wearableSlot) throw new HttpError(400, "Hadiah ini bukan kategori wearable.");
  if (gift.receiverId !== actorId) throw new HttpError(403, "Hanya penerima hadiah yang dapat memakainya.");
  transaction(() => {
    // One wearable per slot per user; previous item in the same slot is unequipped automatically.
    db.prepare("DELETE FROM gift_equipment WHERE user_id = ? AND slot = ?").run(actorId, catalog.wearableSlot);
    db.prepare("DELETE FROM gift_equipment WHERE gift_id = ?").run(giftId);
    db.prepare("INSERT INTO gift_equipment (id, gift_id, couple_id, user_id, slot, created_at) VALUES (?, ?, ?, ?, ?, ?)").run(uid(), giftId, gift.coupleId, actorId, catalog.wearableSlot, nowIso());
    addGiftHistory(giftId, gift.coupleId, actorId, "equipped", gift.name);
  });
  return getGiftEquipment(giftId)!;
}

export function unequipGift(giftId: string, actorId: string): void {
  const gift = getGift(giftId);
  if (!gift) return;
  db.prepare("DELETE FROM gift_equipment WHERE gift_id = ?").run(giftId);
  addGiftHistory(giftId, gift.coupleId, actorId, "unequipped", gift.name);
}

export function deleteGift(giftId: string): void {
  db.prepare("DELETE FROM gifts WHERE id = ?").run(giftId);
}

// ── Bootstrap ────────────────────────────────────────────────────────────────
export function buildBootstrap(userId: string, onlineCheck?: (userId: string) => boolean): BootstrapResponse {
  const profile = getProfileById(userId);
  if (!profile) throw new HttpError(404, "Profil tidak ditemukan.");
  const membership = getMembership(userId);
  const giftCatalog = listGiftCatalog().length ? listGiftCatalog() : GIFT_CATALOG_SEED;
  const base: BootstrapResponse = {
    profile,
    couple: null,
    members: [],
    character: null,
    world: null,
    furniture: [],
    pets: [],
    inventory: [],
    memories: [],
    memoryObjects: [],
    gifts: [],
    giftCatalog,
    giftHistory: [],
    fishCatalog: FISH_CATALOG,
    flowerCatalog: FLOWER_CATALOG,
    reminders: [],
  };
  if (!membership) return base;
  const couple = getCoupleById(membership.coupleId);
  if (!couple) return base;
  const members = getMembers(couple.id).map((m) => ({ ...m, online: onlineCheck ? onlineCheck(m.userId) : false }));
  const memories = listMemories(couple.id);
  const character = getCharacter(userId);
  const weekAgo = Date.now() - 7 * 86400000;
  const reminders = buildReminders(couple, memories.filter((m) => new Date(m.createdAt).getTime() >= weekAgo || ["tanggal_spesial", "anniversary", "ulang_tahun"].includes(m.category)));
  return {
    ...base,
    couple,
    members,
    character,
    world: ensureWorld(couple.id),
    furniture: listFurniture(couple.id),
    pets: listPets(couple.id),
    inventory: listInventory(couple.id),
    memories,
    memoryObjects: listMemoryObjects(couple.id),
    gifts: listGifts(couple.id),
    giftHistory: listGiftHistory(couple.id),
    reminders,
  };
}

export { CHARACTER_OPTIONS };
