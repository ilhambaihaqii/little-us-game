import bcrypt from "bcryptjs";
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { config, ensureDataDirs } from "./config.js";
import { db, initDatabase } from "./db.js";
import * as store from "./store.js";
import { DEFAULT_LOOK, FURNITURE_BY_ID } from "@little-us/shared";
import type { CharacterLook } from "@little-us/types";

export const DEMO_USERS = [
  { email: "biyaa@littleus.app", displayName: "Biyaa", avatarColor: "#F4B6C8" },
  { email: "ilham@littleus.app", displayName: "Ilham", avatarColor: "#C7B2EC" },
];
export const DEMO_PASSWORD = "littleus123";
export const DEMO_INVITE_CODE = "LOVE01";

// ── Tiny PNG generator for demo photos (no external assets needed) ───────────
function crc32(buf: Buffer): number {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    crc ^= buf[i];
    for (let k = 0; k < 8; k++) crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1));
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function pngChunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, "ascii");
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crc]);
}

function hexToRgb(hex: string): [number, number, number] {
  const h = hex.replace("#", "");
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}

/** Render a soft pastel gradient with a big heart silhouette and a date-ish sun. */
function renderDemoPng(topHex: string, bottomHex: string, accentHex: string): Buffer {
  const w = 480;
  const h = 360;
  const top = hexToRgb(topHex);
  const bottom = hexToRgb(bottomHex);
  const accent = hexToRgb(accentHex);
  const raw = Buffer.alloc((w * 4 + 1) * h);
  const cx = w / 2;
  const cy = h / 2 + 6;
  const s = 105;
  for (let y = 0; y < h; y++) {
    const rowStart = y * (w * 4 + 1);
    raw[rowStart] = 0; // filter: none
    const t = y / (h - 1);
    for (let x = 0; x < w; x++) {
      let r = top[0] + (bottom[0] - top[0]) * t;
      let g = top[1] + (bottom[1] - top[1]) * t;
      let b = top[2] + (bottom[2] - top[2]) * t;
      // Heart implicit equation: (x^2 + y^2 - 1)^3 - x^2 y^3 <= 0
      const hx = (x - cx) / s;
      const hy = -(y - cy) / s + 0.15;
      const q = hx * hx + hy * hy - 1;
      const heart = q * q * q - hx * hx * hy * hy * hy;
      if (heart <= 0) {
        const edge = Math.min(1, Math.max(0, -heart * 2.2));
        r = r + (accent[0] - r) * edge;
        g = g + (accent[1] - g) * edge;
        b = b + (accent[2] - b) * edge;
      }
      // little sparkles
      const sx = ((x * 37 + y * 17) % 211) - 105;
      const sy = ((x * 13 + y * 53) % 173) - 86;
      if (sx * sx + sy * sy < 9) {
        r = 255;
        g = 255;
        b = 255;
      }
      const o = rowStart + 1 + x * 4;
      raw[o] = Math.round(r);
      raw[o + 1] = Math.round(g);
      raw[o + 2] = Math.round(b);
      raw[o + 3] = 255;
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  const idat = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    pngChunk("IHDR", ihdr),
    pngChunk("IDAT", idat),
    pngChunk("IEND", Buffer.alloc(0)),
  ]);
}

function writeDemoPhoto(coupleId: string, prefix: string, top: string, bottom: string, accent: string): { storagePath: string; fileName: string; sizeBytes: number } {
  const dir = path.join(config.uploadDir, coupleId);
  fs.mkdirSync(dir, { recursive: true });
  const fileName = `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}.png`;
  const buf = renderDemoPng(top, bottom, accent);
  fs.writeFileSync(path.join(dir, fileName), buf);
  return { storagePath: `${coupleId}/${fileName}`, fileName, sizeBytes: buf.length };
}

export function resetAllTables(): void {
  const tables = [
    "gift_history", "gift_equipment", "gift_placements", "gift_customizations", "gift_assets", "gifts",
    "memory_objects", "memory_reactions", "memory_comments", "memory_assets", "memories",
    "inventory", "garden_plots", "pets", "furniture", "worlds", "characters", "couple_members",
    "couples", "gift_catalog", "profiles",
  ];
  db.exec("PRAGMA foreign_keys = OFF;");
  for (const t of tables) db.exec(`DELETE FROM ${t};`);
  db.exec("PRAGMA foreign_keys = ON;");
  try {
    fs.rmSync(config.uploadDir, { recursive: true, force: true });
  } catch {
    /* ignore */
  }
  fs.mkdirSync(config.uploadDir, { recursive: true });
}

/** Seed the demo couple "Ilham & Biyaa" with rich sample content. Idempotent. */
export function seedDemo(): void {
  ensureDataDirs();
  initDatabase();
  store.seedGiftCatalog();

  if (store.getProfileWithSecretByEmail(DEMO_USERS[0].email)) return;

  const passwordHash = bcrypt.hashSync(DEMO_PASSWORD, 10);
  const biyaa = store.createProfile({ email: DEMO_USERS[0].email, passwordHash, displayName: DEMO_USERS[0].displayName, avatarColor: DEMO_USERS[0].avatarColor });
  const ilham = store.createProfile({ email: DEMO_USERS[1].email, passwordHash, displayName: DEMO_USERS[1].displayName, avatarColor: DEMO_USERS[1].avatarColor });

  const couple = store.createCouple(biyaa.id, { name: "Ilham & Biyaa", anniversaryDate: "2024-02-14", togetherSince: "2024-02-14" });
  db.prepare("UPDATE couples SET invite_code = ?, coins = ? WHERE id = ?").run(DEMO_INVITE_CODE, 940, couple.id);
  store.joinCouple(ilham.id, DEMO_INVITE_CODE);

  // ── Characters ──
  const biyaaLook: CharacterLook = {
    ...DEFAULT_LOOK,
    name: "Biyaa",
    bodyType: "petite",
    modelKind: "girl",
    skinColor: "#F9D7C0",
    eyeShape: "sparkle",
    eyeColor: "#6B4A3A",
    hairStyle: "long",
    hairColor: "#8A5A3C",
    topStyle: "cardigan",
    topColor: "#F8DCE8",
    bottomStyle: "skirt",
    bottomColor: "#FFF0D5",
    shoesStyle: "maryjanes",
    shoesColor: "#E98FAE",
    accessory: "ribbon",
    expression: "blush",
    coupleOutfit: true,
    coupleColor: "#F8DCE8",
  };
  const ilhamLook: CharacterLook = {
    ...DEFAULT_LOOK,
    name: "Ilham",
    bodyType: "tall",
    modelKind: "boy",
    skinColor: "#F0C3A5",
    eyeShape: "happy",
    eyeColor: "#4A3B47",
    hairStyle: "short",
    hairColor: "#3B2B2B",
    topStyle: "hoodie",
    topColor: "#E8DDF8",
    bottomStyle: "pants",
    bottomColor: "#8C86B8",
    shoesStyle: "sneakers",
    shoesColor: "#FFFFFF",
    accessory: "none",
    expression: "smile",
    coupleOutfit: true,
    coupleColor: "#E8DDF8",
  };
  store.updateCharacter(biyaa.id, couple.id, biyaaLook);
  store.updateCharacter(ilham.id, couple.id, ilhamLook);

  // ── Extra furniture ──
  const extraFurniture: { catalogId: string; x: number; z: number; rot: number; color?: string }[] = [
    { catalogId: "bookshelf", x: -3.2, z: 0.2, rot: 0 },
    { catalogId: "tv_console", x: 2.9, z: -0.9, rot: Math.PI },
    { catalogId: "monstera", x: 3.6, z: 3.8, rot: 0 },
    { catalogId: "bed_sakura", x: -8.6, z: -7.4, rot: Math.PI / 2 },
    { catalogId: "nightstand", x: -6.4, z: -8.4, rot: 0 },
    { catalogId: "wardrobe", x: -11.2, z: -3.8, rot: Math.PI / 2 },
    { catalogId: "vanity", x: -5.4, z: -4.4, rot: -Math.PI / 2 },
    { catalogId: "kitchen_counter", x: 7.4, z: -8.6, rot: 0 },
    { catalogId: "fridge", x: 10.0, z: -8.2, rot: -Math.PI / 2 },
    { catalogId: "stove", x: 5.2, z: -8.6, rot: 0 },
    { catalogId: "dining_table", x: 7.4, z: -4.4, rot: 0 },
    { catalogId: "dining_chair", x: 8.8, z: -4.4, rot: -Math.PI / 2 },
    { catalogId: "dining_chair", x: 6.0, z: -4.4, rot: Math.PI / 2 },
    { catalogId: "bathtub", x: -8.8, z: 1.6, rot: Math.PI / 2 },
    { catalogId: "bath_sink", x: -5.4, z: 0.0, rot: -Math.PI / 2 },
    { catalogId: "toilet", x: -5.2, z: 3.4, rot: -Math.PI / 2 },
    { catalogId: "towel_rack", x: -10.9, z: 3.8, rot: Math.PI / 2 },
    { catalogId: "balcony_plant", x: -3.2, z: 5.1, rot: 0 },
    { catalogId: "balcony_lantern", x: 3.2, z: 5.1, rot: 0 },
    { catalogId: "garden_fountain", x: 0.2, z: 11.6, rot: 0 },
    { catalogId: "garden_tree", x: -12.5, z: 15.2, rot: 0 },
    { catalogId: "garden_swing", x: 11.5, z: 14.6, rot: -Math.PI / 4 },
    { catalogId: "flower_bed", x: -3.4, z: 8.6, rot: 0 },
    { catalogId: "garden_lantern", x: 5.2, z: 8.4, rot: 0 },
    { catalogId: "garden_picnic", x: -8.6, z: 9.6, rot: 0.2 },
    { catalogId: "garden_bench", x: -14.5, z: 8.6, rot: Math.PI / 2 },
  ];
  for (const item of extraFurniture) {
    const cat = FURNITURE_BY_ID[item.catalogId];
    if (!cat) continue;
    store.insertFurniture({
      coupleId: couple.id,
      catalogId: cat.id,
      name: cat.name,
      room: cat.roomHint,
      x: item.x,
      y: 0,
      z: item.z,
      rotation: item.rot,
      color: item.color || cat.defaultColor,
      placed: true,
      createdBy: biyaa.id,
    });
  }

  // ── Pets ──
  const mochi = store.insertPet({ coupleId: couple.id, species: "cat", name: "Mochi", color: "#FFF0D5", accessory: "ribbon", createdBy: biyaa.id, x: 2.1, z: 2.4, room: "living" });
  store.updatePet(mochi.id, { hunger: 86, happiness: 92, cleanliness: 88, lastInteractionAt: new Date().toISOString() });
  const biscuit = store.insertPet({ coupleId: couple.id, species: "dog", name: "Biscuit", color: "#E8C9A8", accessory: "scarf", createdBy: ilham.id, x: -1.2, z: 1.2, room: "living" });
  store.updatePet(biscuit.id, { hunger: 78, happiness: 88, cleanliness: 80, lastInteractionAt: new Date().toISOString() });
  const snow = store.insertPet({ coupleId: couple.id, species: "rabbit", name: "Snow", color: "#FFFFFF", accessory: "flower", createdBy: biyaa.id, x: 6.4, z: 9.4, room: "garden" });
  store.updatePet(snow.id, { hunger: 84, happiness: 90, cleanliness: 86, lastInteractionAt: new Date().toISOString() });

  // ── Memories ──
  const memoriesSeed = [
    {
      title: "Pertama Kali Bertemu",
      description: "Hari itu hujan gerimis, dan kamu meminjamkan payungmu. Sejak saat itu semuanya terasa hangat.",
      personalMessage: "Terima kasih sudah jadi tempat pulang paling nyaman, Ilham.",
      eventDate: "2024-01-20",
      location: "Kafe Kecil, Bandung",
      category: "kenangan",
      mood: "🥰",
      colors: ["#F8DCE8", "#E8DDF8", "#F4B6C8"] as [string, string, string],
      object: { type: "tree", zone: "garden", x: -5.6, z: 11.2, label: "Pohon Pertama Bertemu" },
    },
    {
      title: "Sore di Pantai Parangtritis",
      description: "Kita duduk di pasir, berbagi es kelapa, dan menonton matahari tenggelam sampai berbintang.",
      personalMessage: "Setiap matahari terbenam sekarang selalu mengingatkanku padamu.",
      eventDate: "2025-06-12",
      location: "Pantai Parangtritis, Yogyakarta",
      category: "liburan",
      mood: "🌅",
      colors: ["#FFF0D5", "#F5A9A0", "#FFD8A8"] as [string, string, string],
      object: { type: "bench", zone: "garden", x: 4.8, z: 15.4, label: "Bangku Pantai" },
    },
    {
      title: "Anniversary Pertama",
      description: "Makan malam sederhana di dapur kecil, tapi rasanya seperti restoran bintang lima.",
      personalMessage: "Satu tahun, dan aku masih jatuh cinta setiap hari.",
      eventDate: "2025-02-14",
      location: "Rumah Kita",
      category: "anniversary",
      mood: "💞",
      colors: ["#F8DCE8", "#FFF0D5", "#E98FAE"] as [string, string, string],
      object: { type: "monument", zone: "garden", x: -13.2, z: 9.2, label: "Monumen Satu Tahun" },
    },
    {
      title: "Surat Kecil Untukmu",
      description: "Surat yang kamu titipkan di kotak surat taman, berisi 100 alasan kenapa kamu menyayangiku.",
      personalMessage: "Aku masih menyimpan suratnya di laci meja samping tempat tidur.",
      eventDate: "2026-12-01",
      location: "Taman Rumah Kita",
      category: "kencan",
      mood: "💌",
      colors: ["#E8DDF8", "#DDF0DE", "#C7B2EC"] as [string, string, string],
      object: { type: "mailbox", zone: "garden", x: 11.4, z: 9.4, label: "Kotak Surat Cinta" },
    },
  ] as const;

  for (const m of memoriesSeed) {
    const mem = store.createMemory(couple.id, biyaa.id, {
      title: m.title, description: m.description, personalMessage: m.personalMessage, eventDate: m.eventDate,
      location: m.location, category: m.category, mood: m.mood,
    });
    const photo = writeDemoPhoto(couple.id, "memory", m.colors[0], m.colors[1], m.colors[2]);
    store.addMemoryAsset({
      memoryId: mem.id, coupleId: couple.id, kind: "photo", storagePath: photo.storagePath, mimeType: "image/png",
      fileName: `${m.title.slice(0, 24)}.png`, sizeBytes: photo.sizeBytes, durationSeconds: null,
    });
    store.addMemoryComment(mem.id, couple.id, ilham.id, "Aku ingat banget momen ini. Peluk jauh ya 🤍");
    store.toggleMemoryReaction(mem.id, couple.id, ilham.id, "🥰");
    store.insertMemoryObject({
      coupleId: couple.id, memoryId: mem.id, objectType: m.object.type, zone: m.object.zone, x: m.object.x, y: 0, z: m.object.z,
      rotation: 0, scale: 1, label: m.object.label,
    });
  }
  // A Memory Room photo frame linked to the first memory.
  const firstMemory = store.listMemories(couple.id).find((m) => m.title === "Pertama Kali Bertemu");
  if (firstMemory) {
    store.insertMemoryObject({
      coupleId: couple.id, memoryId: firstMemory.id, objectType: "photo_frame", zone: "memory_room", x: 16.4, y: 0, z: 0.6,
      rotation: -Math.PI / 2, scale: 1, label: "Polaroid Pertama",
    });
  }

  // ── Gifts ──
  const teddy = store.createGift(couple.id, ilham.id, {
    catalogId: "teddy",
    name: "Our First Teddy Bear",
    givenDate: "2026-12-18",
    giverId: ilham.id,
    receiverId: biyaa.id,
    message: "Untuk pelukan pertamaku setiap pagi. Semoga teddy ini selalu menemanimu saat aku belum bangun.",
    story: "Dibeli diam-diam di toko sudut jalan saat hujan turun. Aku memilih pita hati karena bentuknya seperti caramu tersenyum.",
    customization: { color: "#F4B6C8", accessory: "Heart Ribbon", ribbonColor: "#F4B6C8", charm: "Heart", engraving: "B & I", scale: 1 },
  });
  const teddyPhoto = writeDemoPhoto(couple.id, "gift", "#F8DCE8", "#FFF0D5", "#F4B6C8");
  store.addGiftAsset({ giftId: teddy.id, coupleId: couple.id, ...teddyPhoto, mimeType: "image/png" });
  store.addGiftPlacement({ giftId: teddy.id, coupleId: couple.id, room: "memory_room", x: 8.2, y: 0, z: 3.5, rotation: -0.4, actorId: biyaa.id });

  const bouquet = store.createGift(couple.id, ilham.id, {
    catalogId: "bouquet", name: "Buket Musim Semi", givenDate: "2026-06-01", giverId: ilham.id, receiverId: biyaa.id,
    message: "Bunga tidak akan layu kalau dirawat di dunia kecil kita.", story: "Hadiah saat pertama kali kita memasak gagal dan tertawa sampai perut sakit.",
    customization: { color: "#F4B6C8", accessory: "Satin Bow", ribbonColor: "#E98FAE", charm: null, engraving: null, scale: 1 },
  });
  store.addGiftPlacement({ giftId: bouquet.id, coupleId: couple.id, room: "memory_room", x: 12.4, y: 0, z: 1.2, rotation: 0.3, actorId: ilham.id });

  const musicBox = store.createGift(couple.id, biyaa.id, {
    catalogId: "music_box", name: "Kotak Musik Ilham", givenDate: "2026-08-17", giverId: biyaa.id, receiverId: ilham.id,
    message: "Semoga melodinya jadi pengantar tidurmu yang paling tenang.", story: "Aku merekam suaraku sendiri di dalam kotak ini, bilang kalau aku sayang kamu.",
    customization: { color: "#E8C9A8", accessory: "Heart Ribbon", ribbonColor: "#C7B2EC", charm: null, engraving: "Lagu Kita", scale: 1 },
  });
  store.addGiftPlacement({ giftId: musicBox.id, coupleId: couple.id, room: "memory_room", x: 14.8, y: 0, z: 3.3, rotation: -0.5, actorId: biyaa.id });

  const necklace = store.createGift(couple.id, ilham.id, {
    catalogId: "necklace", name: "Kalung Hati Pertama", givenDate: "2025-02-14", giverId: ilham.id, receiverId: biyaa.id,
    message: "Liontin kecil ini menyimpan detak jantungku yang pertama kali berdebar untukmu.", story: "Hadiah anniversary pertama, dibungkus kertas kado warna pink yang kamu simpan sampai sekarang.",
    customization: { color: "#F4CE7A", accessory: "Heart Pendant", ribbonColor: "#F4B6C8", charm: null, engraving: "B", scale: 1 },
  });
  store.equipGift(necklace.id, biyaa.id);
  const nPhoto = writeDemoPhoto(couple.id, "gift", "#FFF0D5", "#F8DCE8", "#F4CE7A");
  store.addGiftAsset({ giftId: necklace.id, coupleId: couple.id, ...nPhoto, mimeType: "image/png" });

  const bracelet = store.createGift(couple.id, biyaa.id, {
    catalogId: "bracelet", name: "Gelang Janji", givenDate: "2025-08-17", giverId: biyaa.id, receiverId: ilham.id,
    message: "Setiap maniknya mewakili satu janji kecil yang aku pegang.", story: "Kita membuatnya sendiri di workshop kerajinan saat hujan deras di luar.",
    customization: { color: "#C7B2EC", accessory: "Heart Charm", ribbonColor: "#E8DDF8", charm: null, engraving: "I", scale: 1 },
  });
  store.equipGift(bracelet.id, ilham.id);

  const letter = store.createGift(couple.id, biyaa.id, {
    catalogId: "letter", name: "Surat Cinta Pertama", givenDate: "2024-02-14", giverId: biyaa.id, receiverId: ilham.id,
    message: "Terima kasih sudah menjadi alasan aku tersenyum setiap pagi.", story: "Surat pertama yang aku tulis dengan tangan gemetar, lalu aku selipkan di tas kerjamu.",
    customization: { color: "#FFF0D5", accessory: "Heart Seal", ribbonColor: "#E98FAE", charm: null, engraving: null, scale: 1 },
  });
  store.addGiftPlacement({ giftId: letter.id, coupleId: couple.id, room: "memory_room", x: 6.4, y: 0, z: 1.0, rotation: 0.5, actorId: ilham.id });

  // ── Inventory samples ──
  store.addInventory(couple.id, "fish", "lele", 2);
  store.addInventory(couple.id, "fish", "nila", 1);
  store.addInventory(couple.id, "fish", "cupang", 1);
  store.addInventory(couple.id, "flower", "daisy", 3);
  store.addInventory(couple.id, "flower", "tulip", 2);
  store.addInventory(couple.id, "fish_food", "bait", 5);
  store.addInventory(couple.id, "pet_treat", "treat", 4);
}

/**
 * Rename the legacy demo couple "Bunga & Senja" to "Biyaa & Ilham" in existing
 * databases (accounts, couple, characters, and sample texts). Idempotent.
 */
export function migrateLegacyDemoAccounts(): void {
  const oldBiyaa = store.getProfileWithSecretByEmail("bunga@littleus.app");
  const oldIlham = store.getProfileWithSecretByEmail("senja@littleus.app");
  if (!oldBiyaa && !oldIlham) return;

  if (oldBiyaa && !store.getProfileWithSecretByEmail("biyaa@littleus.app")) {
    db.prepare("UPDATE profiles SET email = ?, display_name = ? WHERE id = ?").run("biyaa@littleus.app", "Biyaa", oldBiyaa.id);
    db.prepare("UPDATE characters SET name = ? WHERE user_id = ? AND name = ?").run("Biyaa", oldBiyaa.id, "Bunga");
  }
  if (oldIlham && !store.getProfileWithSecretByEmail("ilham@littleus.app")) {
    db.prepare("UPDATE profiles SET email = ?, display_name = ? WHERE id = ?").run("ilham@littleus.app", "Ilham", oldIlham.id);
    db.prepare("UPDATE characters SET name = ? WHERE user_id = ? AND name = ?").run("Ilham", oldIlham.id, "Senja");
  }

  const demoCouple = db.prepare("SELECT id FROM couples WHERE invite_code = ?").get(DEMO_INVITE_CODE) as { id: string } | undefined;
  if (!demoCouple) return;
  const coupleId = demoCouple.id;
  db.prepare("UPDATE couples SET name = ? WHERE id = ? AND name = ?").run("Ilham & Biyaa", coupleId, "Bunga & Senja");
  db.prepare("UPDATE memories SET personal_message = ? WHERE couple_id = ? AND personal_message = ?").run(
    "Terima kasih sudah jadi tempat pulang paling nyaman, Ilham.",
    coupleId,
    "Terima kasih sudah jadi tempat pulang paling nyaman, Senja.",
  );
  db.prepare("UPDATE memories SET title = ?, personal_message = ? WHERE couple_id = ? AND title = ?").run(
    "Sore di Pantai Parangtritis",
    "Setiap matahari terbenam sekarang selalu mengingatkanku padamu.",
    coupleId,
    "Senja di Pantai Parangtritis",
  );
  db.prepare("UPDATE memories SET location = ? WHERE couple_id = ? AND location = ?").run("Kafe Kecil, Bandung", coupleId, "Kafe Bunga, Bandung");
  db.prepare("UPDATE memory_objects SET label = ? WHERE couple_id = ? AND label = ?").run("Bangku Pantai", coupleId, "Bangku Senja");
  db.prepare("UPDATE gifts SET name = ? WHERE couple_id = ? AND name = ?").run("Kotak Musik Ilham", coupleId, "Kotak Musik Senja");
  db.prepare("UPDATE gift_customizations SET engraving = 'B & I' WHERE engraving = 'B & S' AND gift_id IN (SELECT id FROM gifts WHERE couple_id = ?)").run(coupleId);
  db.prepare("UPDATE gift_customizations SET engraving = 'I' WHERE engraving = 'S' AND gift_id IN (SELECT id FROM gifts WHERE couple_id = ?)").run(coupleId);
}

/** Called by the server on boot. */
export function seedOnBoot(): void {
  ensureDataDirs();
  initDatabase();
  migrateLegacyDemoAccounts();
  store.seedGiftCatalog();
  if (config.seedDemo) seedDemo();
}

// CLI entry: `tsx src/seed.ts` or `tsx src/seed.ts --reset`
const isDirectRun = (() => {
  try {
    const entry = process.argv[1] ? path.resolve(process.argv[1]).replace(/\\/g, "/") : "";
    return /seed\.(ts|js)$/.test(entry) && !entry.includes("seedOnBoot");
  } catch {
    return false;
  }
})();

if (isDirectRun) {
  ensureDataDirs();
  initDatabase();
  migrateLegacyDemoAccounts();
  if (process.argv.includes("--reset")) {
    resetAllTables();
    console.log("🧹 Semua tabel sudah dikosongkan.");
  }
  store.seedGiftCatalog();
  seedDemo();
  const count = db.prepare("SELECT COUNT(*) AS n FROM profiles").get() as any;
  console.log(`✨ Seed selesai. ${count.n} akun tersedia.`);
  console.log("   Demo login: ilham@littleus.app / biyaa@littleus.app — sandi: littleus123");
  console.log(`   Kode undangan demo: ${DEMO_INVITE_CODE}`);
}
