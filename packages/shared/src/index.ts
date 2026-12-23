import type {
  AccessoryStyle,
  BodyType,
  CharacterLook,
  CharacterModelKind,
  EyeShape,
  FishDefinition,
  FlowerDefinition,
  FurnitureItem,
  FurnitureSnapshot,
  GardenPlot,
  GardenState,
  GiftCatalogItem,
  GiftCategory,
  GiftCustomization,
  GiftModelType,
  HairStyle,
  InteractionType,
  Memory,
  MemoryCategory,
  MemoryObjectType,
  MinigameRoomState,
  Pet,
  PetAccessory,
  PetSpecies,
  Reminder,
  RoomZone,
  ShoesStyle,
  TopStyle,
  BottomStyle,
  ExpressionStyle,
  WearableSlot,
  WorldConfig,
  Couple,
} from "@little-us/types";

// ── Brand palette ────────────────────────────────────────────────────────────
export const PALETTE = {
  pink: "#F8DCE8",
  lavender: "#E8DDF8",
  mint: "#DDF0DE",
  cream: "#FFF0D5",
  ink: "#4A3B47",
  inkSoft: "#7D6B79",
  rose: "#E98FAE",
  roseDeep: "#D66B8F",
  lilac: "#A98BD6",
  sage: "#7DAE8A",
  butter: "#F4CE7A",
  white: "#FFFDFB",
} as const;

export const GAME_TAGLINE = "A little world, made for two.";

// ── Character options ────────────────────────────────────────────────────────
export const SKIN_TONES = ["#FFE6D5", "#F9D7C0", "#F0C3A5", "#E3AE8A", "#C98F6B", "#A66E4E", "#7C4F38", "#5C3828"];
export const HAIR_COLORS = ["#3B2B2B", "#5A3B2E", "#8A5A3C", "#C58B5A", "#E8C07A", "#F4E6DA", "#D98CA6", "#B79BE0", "#8FB8E8", "#9ED0B0"];
export const EYE_COLORS = ["#4A3B47", "#6B4A3A", "#8C6B4F", "#4F7DA3", "#5B9A7A", "#9A6BB8", "#C25E7A", "#3A3A4A"];
export const PASTEL_COLORS = ["#F8DCE8", "#E8DDF8", "#DDF0DE", "#FFF0D5", "#F4B6C8", "#C7B2EC", "#A8D8C0", "#F7D08A", "#F5A9A0", "#9CC7E8", "#FFFFFF", "#5C4A58", "#F2A7C3", "#B8A1E3"];

export const CHARACTER_OPTIONS = {
  modelKind: [
    { value: "classic", label: "Klasik" },
    { value: "boy", label: "Anak Laki-laki" },
    { value: "girl", label: "Anak Perempuan" },
  ] as { value: CharacterModelKind; label: string }[],
  bodyType: [
    { value: "petite", label: "Mungil" },
    { value: "standard", label: "Standar" },
    { value: "tall", label: "Tinggi" },
  ] as { value: BodyType; label: string }[],
  eyeShape: [
    { value: "round", label: "Bulat" },
    { value: "sleepy", label: "Ngantuk" },
    { value: "sparkle", label: "Berbinar" },
    { value: "happy", label: "Ceria" },
  ] as { value: EyeShape; label: string }[],
  hairStyle: [
    { value: "short", label: "Pendek" },
    { value: "bob", label: "Bob" },
    { value: "long", label: "Panjang" },
    { value: "twin", label: "Kuncir Dua" },
    { value: "bun", label: "Sanggul" },
    { value: "wavy", label: "Bergelombang" },
    { value: "ponytail", label: "Kuncir Kuda" },
  ] as { value: HairStyle; label: string }[],
  topStyle: [
    { value: "sweater", label: "Sweater" },
    { value: "hoodie", label: "Hoodie" },
    { value: "tee", label: "Kaos" },
    { value: "dress", label: "Dress" },
    { value: "cardigan", label: "Cardigan" },
    { value: "overalls", label: "Overall" },
    { value: "pajamas", label: "Piyama" },
    { value: "summer", label: "Musim Panas" },
    { value: "seasonal", label: "Musim Dingin" },
  ] as { value: TopStyle; label: string }[],
  bottomStyle: [
    { value: "pants", label: "Celana Panjang" },
    { value: "skirt", label: "Rok" },
    { value: "shorts", label: "Celana Pendek" },
  ] as { value: BottomStyle; label: string }[],
  shoesStyle: [
    { value: "sneakers", label: "Sneakers" },
    { value: "boots", label: "Boots" },
    { value: "maryjanes", label: "Mary Janes" },
    { value: "slippers", label: "Sandal" },
  ] as { value: ShoesStyle; label: string }[],
  accessory: [
    { value: "none", label: "Tanpa Aksesori" },
    { value: "glasses", label: "Kacamata" },
    { value: "ribbon", label: "Pita Rambut" },
    { value: "headphones", label: "Headphone" },
    { value: "flower", label: "Bunga" },
    { value: "cap", label: "Topi" },
  ] as { value: AccessoryStyle; label: string }[],
  expression: [
    { value: "smile", label: "Senyum" },
    { value: "blush", label: "Malu" },
    { value: "wink", label: "Kedip" },
    { value: "sleepy", label: "Ngantuk" },
    { value: "pout", label: "Cemberut" },
    { value: "joy", label: "Gembira" },
  ] as { value: ExpressionStyle; label: string }[],
};

export const COUPLE_OUTFITS = [
  { key: "strawberry_milk", label: "Strawberry Milk", a: "#F8DCE8", b: "#FFF0D5" },
  { key: "lavender_sky", label: "Lavender Sky", a: "#E8DDF8", b: "#C7D9F5" },
  { key: "matcha_latte", label: "Matcha Latte", a: "#DDF0DE", b: "#FFF4D9" },
  { key: "peach_sunset", label: "Peach Sunset", a: "#FFD9C7", b: "#F6C5D4" },
  { key: "midnight_stars", label: "Midnight Stars", a: "#6B5B8E", b: "#4A3F66" },
  { key: "ocean_breeze", label: "Ocean Breeze", a: "#BFE3F2", b: "#E6F4F8" },
];

export const DEFAULT_LOOK: CharacterLook = {
  name: "Aku",
  modelKind: "classic",
  bodyType: "standard",
  skinColor: "#FFE6D5",
  eyeShape: "round",
  eyeColor: "#4A3B47",
  hairStyle: "short",
  hairColor: "#3B2B2B",
  topStyle: "sweater",
  topColor: "#F8DCE8",
  bottomStyle: "pants",
  bottomColor: "#E8DDF8",
  shoesStyle: "sneakers",
  shoesColor: "#FFFFFF",
  accessory: "none",
  expression: "smile",
  coupleOutfit: false,
  coupleColor: "#F8DCE8",
};

export const EMOJIS = ["💗", "🥰", "😘", "🌸", "✨", "😊", "🥺", "😂", "🎀", "🧸", "🍓", "🌙", "🫶", "💐"];

export const INTERACTIONS: {
  type: InteractionType;
  label: string;
  emoji: string;
  requiresConsent: boolean;
  description: string;
}[] = [
  { type: "wave", label: "Melambaikan Tangan", emoji: "👋", requiresConsent: false, description: "Sapa pasanganmu dari jauh." },
  { type: "hug", label: "Berpelukan", emoji: "🤗", requiresConsent: true, description: "Pelukan hangat, perlu izin pasangan." },
  { type: "hold_hands", label: "Bergandengan Tangan", emoji: "🫶", requiresConsent: true, description: "Jalan berdua sambil bergandengan." },
  { type: "dance", label: "Menari Bersama", emoji: "💃", requiresConsent: true, description: "Menari gemas berdua." },
  { type: "sit", label: "Duduk Berdua", emoji: "🪑", requiresConsent: true, description: "Duduk santai berdampingan." },
  { type: "kiss", label: "Ciuman Manis", emoji: "😘", requiresConsent: true, description: "Ciuman di pipi, hanya dengan izin." },
  { type: "follow", label: "Ikuti Pasangan", emoji: "🚶", requiresConsent: true, description: "Karakter mengikuti pasanganmu." },
];

// ── Zones ────────────────────────────────────────────────────────────────────
export interface ZoneInfo {
  id: RoomZone;
  label: string;
  emoji: string;
  color: string;
  floor: string;
}

export const ZONES: ZoneInfo[] = [
  { id: "living", label: "Living Room", emoji: "🛋️", color: "#F8DCE8", floor: "#FBE8EF" },
  { id: "bedroom", label: "Bedroom", emoji: "🛏️", color: "#E8DDF8", floor: "#EEE5FA" },
  { id: "kitchen", label: "Kitchen", emoji: "🍳", color: "#FFF0D5", floor: "#FFF3E0" },
  { id: "bathroom", label: "Bathroom", emoji: "🛁", color: "#DDF0DE", floor: "#E3F4ED" },
  { id: "balcony", label: "Balcony", emoji: "🌤️", color: "#FFF7E8", floor: "#F3E4D2" },
  { id: "garden", label: "Garden", emoji: "🌷", color: "#DDF0DE", floor: "#B9DFB9" },
  { id: "memory_room", label: "Memory Room", emoji: "🖼️", color: "#F4E6F7", floor: "#F2E4F4" },
];

export const ZONE_LABEL: Record<RoomZone, string> = ZONES.reduce(
  (acc, z) => ({ ...acc, [z.id]: `${z.emoji} ${z.label}` }),
  {} as Record<RoomZone, string>,
);

export const WORLD_BOUNDS = { minX: -19, maxX: 19, minZ: -11, maxZ: 19 };

export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function clampToWorld(x: number, z: number): { x: number; z: number } {
  return { x: clamp(x, WORLD_BOUNDS.minX, WORLD_BOUNDS.maxX), z: clamp(z, WORLD_BOUNDS.minZ, WORLD_BOUNDS.maxZ) };
}

/** Which cozy zone a world position belongs to (used for pet rooms + UI hints). */
export function zoneAt(x: number, z: number): RoomZone {
  if (z > 5.6) return "garden";
  if (x >= -4 && x <= 4 && z > 4.6) return "balcony";
  if (z > -2.2) {
    if (x < -4) return "bathroom";
    if (x > 4) return "memory_room";
    return "living";
  }
  if (x < -3) return "bedroom";
  if (x > 3) return "kitchen";
  return "living";
}

// ── Furniture catalog ────────────────────────────────────────────────────────
export type FurnitureModelType =
  | "sofa" | "coffee_table" | "tv" | "bookshelf" | "rug" | "floor_lamp" | "plant" | "cushion"
  | "bed" | "nightstand" | "wardrobe" | "vanity" | "vanity_mirror"
  | "kitchen_counter" | "fridge" | "dining_table" | "dining_chair" | "stove" | "sink"
  | "bathtub" | "toilet" | "mirror" | "towel_rack"
  | "bench" | "fountain" | "tree" | "flower_bed" | "mailbox" | "swing" | "gazebo" | "bird_bath" | "lantern" | "hammock" | "picnic_table";

export interface FurnitureCatalogItem {
  id: string;
  name: string;
  description: string;
  price: number;
  roomHint: RoomZone;
  category: "seating" | "table" | "storage" | "decor" | "lighting" | "appliance" | "outdoor" | "rug";
  modelType: FurnitureModelType;
  defaultColor: string;
  palette: string[];
  size: number;
}

export const FURNITURE_CATALOG: FurnitureCatalogItem[] = [
  { id: "sofa_cloud", name: "Cloud Sofa", description: "Sofa empuk warna pastel untuk bersantai berdua.", price: 180, roomHint: "living", category: "seating", modelType: "sofa", defaultColor: "#F8DCE8", palette: ["#F8DCE8", "#E8DDF8", "#DDF0DE", "#FFF0D5", "#C7D9F5"], size: 1.25 },
  { id: "coffee_table", name: "Meja Kopi Kayu", description: "Meja rendah untuk cangkir cokelat hangat.", price: 90, roomHint: "living", category: "table", modelType: "coffee_table", defaultColor: "#E8C9A8", palette: ["#E8C9A8", "#D9B18C", "#F3E3D3", "#B9A48C"], size: 0.75 },
  { id: "tv_console", name: "TV & Console", description: "Nonton film favorit berdua di sofa.", price: 240, roomHint: "living", category: "appliance", modelType: "tv", defaultColor: "#5C4A58", palette: ["#5C4A58", "#FFFFFF", "#F8DCE8"], size: 0.9 },
  { id: "bookshelf", name: "Rak Buku Pelangi", description: "Rak buku dengan koleksi cerita favorit.", price: 120, roomHint: "living", category: "storage", modelType: "bookshelf", defaultColor: "#E8C9A8", palette: ["#E8C9A8", "#F8DCE8", "#E8DDF8", "#DDF0DE"], size: 0.55 },
  { id: "rug_heart", name: "Karpet Hati", description: "Karpet bulu lembut berbentuk hati.", price: 70, roomHint: "living", category: "rug", modelType: "rug", defaultColor: "#F8DCE8", palette: ["#F8DCE8", "#E8DDF8", "#DDF0DE", "#FFF0D5"], size: 1.2 },
  { id: "floor_lamp", name: "Lampu Lantai Awan", description: "Cahaya hangat untuk malam berdua.", price: 65, roomHint: "living", category: "lighting", modelType: "floor_lamp", defaultColor: "#FFF0D5", palette: ["#FFF0D5", "#F8DCE8", "#E8DDF8", "#DDF0DE"], size: 0.4 },
  { id: "monstera", name: "Tanaman Monstera", description: "Tanaman hijau yang menyegarkan ruangan.", price: 55, roomHint: "living", category: "decor", modelType: "plant", defaultColor: "#A8D8B9", palette: ["#A8D8B9", "#8FC7A4", "#C7E6C7"], size: 0.45 },
  { id: "cushion_set", name: "Bantal Hati", description: "Dua bantal hati yang empuk.", price: 40, roomHint: "living", category: "decor", modelType: "cushion", defaultColor: "#F4B6C8", palette: ["#F4B6C8", "#C7B2EC", "#A8D8C0", "#FFF0D5"], size: 0.4 },
  { id: "bed_sakura", name: "Kasur Sakura", description: "Kasur besar dengan selimut awan.", price: 260, roomHint: "bedroom", category: "seating", modelType: "bed", defaultColor: "#F8DCE8", palette: ["#F8DCE8", "#E8DDF8", "#DDF0DE", "#FFF0D5", "#C7D9F5"], size: 1.3 },
  { id: "nightstand", name: "Meja Samping", description: "Tempat lampu tidur dan buku harian.", price: 80, roomHint: "bedroom", category: "table", modelType: "nightstand", defaultColor: "#E8C9A8", palette: ["#E8C9A8", "#F3E3D3", "#F8DCE8", "#E8DDF8"], size: 0.45 },
  { id: "wardrobe", name: "Lemari Pakaian", description: "Lemari untuk couple outfit kalian.", price: 170, roomHint: "bedroom", category: "storage", modelType: "wardrobe", defaultColor: "#E8C9A8", palette: ["#E8C9A8", "#F8DCE8", "#E8DDF8", "#DDF0DE", "#FFFFFF"], size: 0.8 },
  { id: "vanity", name: "Meja Rias", description: "Meja rias dengan cermin bulat yang menggemaskan.", price: 150, roomHint: "bedroom", category: "table", modelType: "vanity", defaultColor: "#F8DCE8", palette: ["#F8DCE8", "#E8DDF8", "#FFF0D5", "#FFFFFF"], size: 0.6 },
  { id: "kitchen_counter", name: "Kitchen Counter", description: "Meja dapur lengkap untuk memasak bersama.", price: 200, roomHint: "kitchen", category: "appliance", modelType: "kitchen_counter", defaultColor: "#DDF0DE", palette: ["#DDF0DE", "#F8DCE8", "#FFF0D5", "#FFFFFF", "#C7D9F5"], size: 1.1 },
  { id: "fridge", name: "Kulkas Mint", description: "Kulkas penuh camilan dan es krim.", price: 190, roomHint: "kitchen", category: "appliance", modelType: "fridge", defaultColor: "#DDF0DE", palette: ["#DDF0DE", "#F8DCE8", "#FFF0D5", "#FFFFFF"], size: 0.6 },
  { id: "dining_table", name: "Meja Makan Berdua", description: "Meja kayu untuk makan malam berdua.", price: 140, roomHint: "kitchen", category: "table", modelType: "dining_table", defaultColor: "#E8C9A8", palette: ["#E8C9A8", "#F3E3D3", "#F8DCE8"], size: 0.85 },
  { id: "dining_chair", name: "Kursi Makan", description: "Kursi empuk dengan bantal pastel.", price: 45, roomHint: "kitchen", category: "seating", modelType: "dining_chair", defaultColor: "#F8DCE8", palette: ["#F8DCE8", "#E8DDF8", "#DDF0DE", "#FFF0D5"], size: 0.35 },
  { id: "stove", name: "Kompor Lucu", description: "Untuk memanggang kue dan memasak sup.", price: 130, roomHint: "kitchen", category: "appliance", modelType: "stove", defaultColor: "#FFFFFF", palette: ["#FFFFFF", "#F8DCE8", "#DDF0DE", "#E8DDF8"], size: 0.55 },
  { id: "kitchen_sink", name: "Wastafel Dapur", description: "Tempat mencuci buah dan piring.", price: 100, roomHint: "kitchen", category: "appliance", modelType: "sink", defaultColor: "#E6F4F8", palette: ["#E6F4F8", "#FFFFFF", "#DDF0DE"], size: 0.55 },
  { id: "bathtub", name: "Bathtub Buih", description: "Bathtub dengan buih dan bebek karet.", price: 220, roomHint: "bathroom", category: "appliance", modelType: "bathtub", defaultColor: "#FFFFFF", palette: ["#FFFFFF", "#F8DCE8", "#DDF0DE", "#C7D9F5"], size: 0.9 },
  { id: "bath_sink", name: "Wastafel Mungil", description: "Wastafel dengan cermin hati.", price: 95, roomHint: "bathroom", category: "appliance", modelType: "sink", defaultColor: "#FFFFFF", palette: ["#FFFFFF", "#F8DCE8", "#E8DDF8"], size: 0.5 },
  { id: "toilet", name: "Toilet Awan", description: "Toilet lucu yang bersih dan menggemaskan.", price: 85, roomHint: "bathroom", category: "appliance", modelType: "toilet", defaultColor: "#FFFFFF", palette: ["#FFFFFF", "#F8DCE8", "#DDF0DE"], size: 0.45 },
  { id: "bath_mirror", name: "Cermin Hati", description: "Cermin dinding berbentuk hati.", price: 60, roomHint: "bathroom", category: "decor", modelType: "mirror", defaultColor: "#F8DCE8", palette: ["#F8DCE8", "#E8DDF8", "#FFF0D5"], size: 0.4 },
  { id: "towel_rack", name: "Rak Handuk", description: "Handuk lembut warna pastel.", price: 50, roomHint: "bathroom", category: "decor", modelType: "towel_rack", defaultColor: "#DDF0DE", palette: ["#DDF0DE", "#F8DCE8", "#FFF0D5"], size: 0.4 },
  { id: "garden_bench", name: "Bangku Taman", description: "Bangku putih untuk menikmati senja.", price: 110, roomHint: "garden", category: "outdoor", modelType: "bench", defaultColor: "#FFFFFF", palette: ["#FFFFFF", "#F8DCE8", "#DDF0DE"], size: 0.8 },
  { id: "garden_fountain", name: "Air Mancur Kecil", description: "Air mancur gemericik di tengah taman.", price: 280, roomHint: "garden", category: "outdoor", modelType: "fountain", defaultColor: "#E6F4F8", palette: ["#E6F4F8", "#F8DCE8", "#FFFFFF"], size: 1.0 },
  { id: "garden_tree", name: "Pohon Sakura", description: "Pohon sakura yang berguguran setiap hari.", price: 150, roomHint: "garden", category: "outdoor", modelType: "tree", defaultColor: "#F4B6C8", palette: ["#F4B6C8", "#A8D8B9", "#C7B2EC", "#F7D08A"], size: 1.1 },
  { id: "flower_bed", name: "Petak Bunga", description: "Bunga warna-warni untuk taman.", price: 75, roomHint: "garden", category: "outdoor", modelType: "flower_bed", defaultColor: "#F4B6C8", palette: ["#F4B6C8", "#C7B2EC", "#F7D08A", "#F5A9A0", "#FFFFFF"], size: 0.65 },
  { id: "garden_mailbox", name: "Kotak Surat Cinta", description: "Tempat surat-surat manis kalian.", price: 65, roomHint: "garden", category: "outdoor", modelType: "mailbox", defaultColor: "#F4B6C8", palette: ["#F4B6C8", "#C7B2EC", "#A8D8C0", "#FFF0D5"], size: 0.45 },
  { id: "garden_swing", name: "Ayunan Berdua", description: "Ayunan gantung dengan bunga rambat.", price: 230, roomHint: "garden", category: "outdoor", modelType: "swing", defaultColor: "#FFF0D5", palette: ["#FFF0D5", "#F8DCE8", "#E8DDF8", "#DDF0DE"], size: 1.0 },
  { id: "garden_lantern", name: "Lentera Taman", description: "Lentera hangat untuk malam berbintang.", price: 55, roomHint: "garden", category: "lighting", modelType: "lantern", defaultColor: "#FFF0D5", palette: ["#FFF0D5", "#F8DCE8", "#E8DDF8"], size: 0.3 },
  { id: "garden_hammock", name: "Hammock Santai", description: "Hammock untuk rebahan sore.", price: 160, roomHint: "garden", category: "outdoor", modelType: "hammock", defaultColor: "#F8DCE8", palette: ["#F8DCE8", "#DDF0DE", "#E8DDF8", "#FFF0D5"], size: 0.9 },
  { id: "garden_picnic", name: "Meja Piknik", description: "Piknik kecil di rumput taman.", price: 135, roomHint: "garden", category: "outdoor", modelType: "picnic_table", defaultColor: "#E8C9A8", palette: ["#E8C9A8", "#F8DCE8", "#DDF0DE"], size: 0.8 },
  { id: "balcony_lantern", name: "Lampu Teras", description: "Lampu gantung untuk balkon.", price: 60, roomHint: "balcony", category: "lighting", modelType: "lantern", defaultColor: "#FFF0D5", palette: ["#FFF0D5", "#F8DCE8", "#E8DDF8"], size: 0.3 },
  { id: "balcony_plant", name: "Pot Bunga Balkon", description: "Pot terakota dengan bunga daisy.", price: 50, roomHint: "balcony", category: "decor", modelType: "flower_bed", defaultColor: "#F7D08A", palette: ["#F7D08A", "#F4B6C8", "#C7B2EC", "#FFFFFF"], size: 0.45 },
];

export const FURNITURE_BY_ID: Record<string, FurnitureCatalogItem> = Object.fromEntries(FURNITURE_CATALOG.map((f) => [f.id, f]));

// ── Gift catalog (system-managed, seeded to DB) ──────────────────────────────
const GIFT_ACCESSORIES = ["Tanpa Aksesori", "Heart Ribbon", "Satin Bow", "Little Charm", "Star Tag", "Pearl Detail"];

export const GIFT_CATALOG_SEED: GiftCatalogItem[] = [
  { id: "teddy", slug: "teddy-bear", name: "Teddy Bear", category: "display", modelType: "teddy", description: "Boneka beruang klasik yang lembut untuk dipeluk.", baseColors: ["#F4B6C8", "#E8C9A8", "#C7B2EC", "#FFF0D5", "#C7D9F5", "#FFFFFF"], accessories: ["Heart Ribbon", "Satin Bow", "Star Tag", "Tanpa Aksesori"], defaultAccessory: "Heart Ribbon", defaultColor: "#F4B6C8", wearableSlot: null, rarity: "common" },
  { id: "bunny_plush", slug: "bunny-plush", name: "Bunny Plush", category: "display", modelType: "bunny_plush", description: "Kelinci mungil bertelinga panjang dengan ekspresi ramah.", baseColors: ["#FFFFFF", "#F8DCE8", "#E8DDF8", "#DDF0DE", "#FFF0D5"], accessories: ["Heart Ribbon", "Satin Bow", "Pearl Detail", "Tanpa Aksesori"], defaultAccessory: "Satin Bow", defaultColor: "#F8DCE8", wearableSlot: null, rarity: "common" },
  { id: "bouquet", slug: "flower-bouquet", name: "Buket Bunga", category: "display", modelType: "bouquet", description: "Buket bunga cantik yang tidak pernah layu.", baseColors: ["#F4B6C8", "#F7D08A", "#C7B2EC", "#F5A9A0", "#FFFFFF"], accessories: ["Satin Bow", "Heart Ribbon", "Pearl Detail", "Tanpa Aksesori"], defaultAccessory: "Satin Bow", defaultColor: "#F4B6C8", wearableSlot: null, rarity: "special" },
  { id: "gift_box", slug: "keepsake-box", name: "Kotak Hadiah", category: "display", modelType: "gift_box", description: "Kotak hadiah dengan pita yang bisa disesuaikan.", baseColors: ["#F8DCE8", "#E8DDF8", "#DDF0DE", "#FFF0D5", "#C7D9F5"], accessories: ["Heart Ribbon", "Satin Bow", "Star Tag", "Little Charm", "Tanpa Aksesori"], defaultAccessory: "Satin Bow", defaultColor: "#F8DCE8", wearableSlot: null, rarity: "common" },
  { id: "music_box", slug: "music-box", name: "Kotak Musik", category: "display", modelType: "music_box", description: "Memutar melodi lembut saat tutupnya dibuka.", baseColors: ["#E8C9A8", "#F8DCE8", "#E8DDF8", "#FFF0D5"], accessories: ["Heart Ribbon", "Pearl Detail", "Tanpa Aksesori"], defaultAccessory: "Heart Ribbon", defaultColor: "#E8C9A8", wearableSlot: null, rarity: "special" },
  { id: "photo_frame", slug: "photo-frame", name: "Bingkai Foto", category: "display", modelType: "photo_frame", description: "Bingkai foto untuk memajang kenangan favorit.", baseColors: ["#FFFFFF", "#E8C9A8", "#F8DCE8", "#E8DDF8", "#DDF0DE"], accessories: ["Heart Ribbon", "Little Charm", "Tanpa Aksesori"], defaultAccessory: "Little Charm", defaultColor: "#FFFFFF", wearableSlot: null, rarity: "common" },
  { id: "mug", slug: "couple-mug", name: "Mug Berdua", category: "display", modelType: "mug", description: "Mug hangat untuk cokelat panas berdua.", baseColors: ["#FFFFFF", "#F8DCE8", "#E8DDF8", "#DDF0DE", "#FFF0D5"], accessories: ["Heart Ribbon", "Little Charm", "Tanpa Aksesori"], defaultAccessory: "Heart Ribbon", defaultColor: "#FFFFFF", wearableSlot: null, rarity: "common" },
  { id: "necklace", slug: "heart-necklace", name: "Kalung Hati", category: "wearable", modelType: "necklace", description: "Kalung liontin hati yang bisa dipakai karakter.", baseColors: ["#F4CE7A", "#E6E6F0", "#F4B6C8", "#C7B2EC"], accessories: ["Heart Pendant", "Star Charm", "Pearl Drop", "Tanpa Aksesori"], defaultAccessory: "Heart Pendant", defaultColor: "#F4CE7A", wearableSlot: "neck", rarity: "treasure" },
  { id: "bracelet", slug: "promise-bracelet", name: "Gelang Janji", category: "wearable", modelType: "bracelet", description: "Gelang manik-manik dengan liontin kecil.", baseColors: ["#F4B6C8", "#C7B2EC", "#A8D8C0", "#F4CE7A", "#C7D9F5"], accessories: ["Heart Charm", "Star Tag", "Pearl Detail", "Tanpa Aksesori"], defaultAccessory: "Heart Charm", defaultColor: "#F4B6C8", wearableSlot: "wrist", rarity: "special" },
  { id: "ring", slug: "promise-ring", name: "Cincin Janji", category: "wearable", modelType: "ring", description: "Cincin mungil dengan permata berbentuk hati.", baseColors: ["#F4CE7A", "#E6E6F0", "#F4B6C8"], accessories: ["Heart Gem", "Star Gem", "Pearl Detail", "Tanpa Aksesori"], defaultAccessory: "Heart Gem", defaultColor: "#F4CE7A", wearableSlot: "finger", rarity: "treasure" },
  { id: "watch", slug: "couple-watch", name: "Jam Tangan", category: "wearable", modelType: "watch", description: "Jam tangan klasik untuk mengingat setiap detik bersama.", baseColors: ["#E8C9A8", "#F8DCE8", "#5C4A58", "#C7D9F5", "#FFFFFF"], accessories: ["Heart Charm", "Star Tag", "Tanpa Aksesori"], defaultAccessory: "Tanpa Aksesori", defaultColor: "#E8C9A8", wearableSlot: "wrist", rarity: "special" },
  { id: "hair_clip", slug: "flower-hair-clip", name: "Jepit Rambut Bunga", category: "wearable", modelType: "hair_clip", description: "Jepit rambut lucu untuk mempercantik gaya rambut.", baseColors: ["#F4B6C8", "#F7D08A", "#C7B2EC", "#FFFFFF", "#F5A9A0"], accessories: ["Heart Ribbon", "Pearl Detail", "Tanpa Aksesori"], defaultAccessory: "Pearl Detail", defaultColor: "#F4B6C8", wearableSlot: "hair", rarity: "common" },
  { id: "keychain", slug: "love-keychain", name: "Gantungan Kunci", category: "wearable", modelType: "keychain", description: "Gantungan kunci mungil yang bisa dikaitkan di tas karakter.", baseColors: ["#F8DCE8", "#F4CE7A", "#C7B2EC", "#DDF0DE", "#F5A9A0"], accessories: ["Heart Charm", "Star Tag", "Little Charm", "Tanpa Aksesori"], defaultAccessory: "Heart Charm", defaultColor: "#F4CE7A", wearableSlot: "charm", rarity: "common" },
  { id: "letter", slug: "love-letter", name: "Surat Cinta", category: "display", modelType: "letter", description: "Amplop surat dengan segel lilin hati.", baseColors: ["#FFF0D5", "#F8DCE8", "#FFFFFF", "#E8DDF8"], accessories: ["Heart Seal", "Star Seal", "Tanpa Aksesori"], defaultAccessory: "Heart Seal", defaultColor: "#FFF0D5", wearableSlot: null, rarity: "common" },
];

export const GIFT_CATALOG: Record<string, GiftCatalogItem> = Object.fromEntries(GIFT_CATALOG_SEED.map((g) => [g.id, g]));

export const GIFT_MODEL_LABELS: Record<GiftModelType, string> = {
  teddy: "Teddy Bear", bunny_plush: "Bunny Plush", bouquet: "Buket Bunga", gift_box: "Kotak Hadiah", ring: "Cincin", necklace: "Kalung", bracelet: "Gelang", watch: "Jam Tangan", keychain: "Gantungan Kunci", letter: "Surat", music_box: "Kotak Musik", hair_clip: "Jepit Rambut", photo_frame: "Bingkai Foto", mug: "Mug",
};

export const GIFT_CATEGORY_LABEL: Record<GiftCategory, string> = { wearable: "Wearable", display: "Display" };

export const WEARABLE_SLOT_LABEL: Record<WearableSlot, string> = {
  neck: "Leher", wrist: "Pergelangan", finger: "Jari", hair: "Rambut", charm: "Gantungan",
};

export const RIBBON_COLORS = ["#F4B6C8", "#E98FAE", "#C7B2EC", "#A8D8C0", "#F4CE7A", "#9CC7E8", "#FFFFFF", "#E63950"];

export const DEFAULT_GIFT_CUSTOMIZATION: Omit<GiftCustomization, "giftId"> = {
  color: "#F8DCE8",
  accessory: "Heart Ribbon",
  ribbonColor: "#E98FAE",
  charm: "Heart",
  engraving: "",
  scale: 1,
};

/** Upgrade older customization rows safely. */
export function normalizeCustomization(c: Partial<GiftCustomization> | null | undefined, base?: GiftCatalogItem): Omit<GiftCustomization, "giftId"> {
  return {
    color: c?.color || base?.defaultColor || "#F8DCE8",
    accessory: c?.accessory ?? base?.defaultAccessory ?? "Heart Ribbon",
    ribbonColor: c?.ribbonColor || "#E98FAE",
    charm: c?.charm ?? "Heart",
    engraving: c?.engraving ?? "",
    scale: typeof c?.scale === "number" ? c.scale : 1,
  };
}

// ── Fish & flowers ───────────────────────────────────────────────────────────
export const FISH_CATALOG: FishDefinition[] = [
  { key: "nila", name: "Ikan Nila Pastel", emoji: "🐟", rarity: "common", minWeight: 0.4, reward: 12, chance: 34 },
  { key: "mas", name: "Ikan Mas Perak", emoji: "🐠", rarity: "common", minWeight: 0.6, reward: 16, chance: 28 },
  { key: "lele", name: "Lele Kumis", emoji: "🐡", rarity: "uncommon", minWeight: 0.9, reward: 24, chance: 18 },
  { key: "koi", name: "Koi Sakura", emoji: "🎏", rarity: "rare", minWeight: 1.4, reward: 40, chance: 12 },
  { key: "cupang", name: "Cupang Pelangi", emoji: "🪸", rarity: "rare", minWeight: 0.3, reward: 50, chance: 6 },
  { key: "emas", name: "Ikan Mas Emas Legenda", emoji: "✨", rarity: "legendary", minWeight: 2.5, reward: 120, chance: 2 },
];

export const FLOWER_CATALOG: FlowerDefinition[] = [
  { key: "daisy", name: "Daisy Putih", emoji: "🌼", growSeconds: 25, reward: 14, seedPrice: 5 },
  { key: "tulip", name: "Tulip Pink", emoji: "🌷", growSeconds: 40, reward: 22, seedPrice: 8 },
  { key: "matahari", name: "Bunga Matahari", emoji: "🌻", growSeconds: 60, reward: 34, seedPrice: 12 },
  { key: "lavender", name: "Lavender Ungu", emoji: "💜", growSeconds: 80, reward: 46, seedPrice: 15 },
  { key: "sakura", name: "Bunga Sakura", emoji: "🌸", growSeconds: 110, reward: 65, seedPrice: 20 },
];

export const DEFAULT_GARDEN_PLOTS = 6;

export function createEmptyGarden(): GardenState {
  return {
    plots: Array.from({ length: DEFAULT_GARDEN_PLOTS }, (_, i) => ({
      id: i,
      stage: "empty" as const,
      flowerKey: null,
      flowerName: null,
      flowerEmoji: null,
      plantedBy: null,
      plantedAt: 0,
      readyAt: 0,
      wateredBy: [],
    })),
  };
}

export function emptyMinigameState(): MinigameRoomState {
  return { active: "none", fishing: null, match: null, garden: createEmptyGarden() };
}

// ── Memory metadata ──────────────────────────────────────────────────────────
export const MEMORY_CATEGORIES: { value: MemoryCategory; label: string; emoji: string; color: string }[] = [
  { value: "kenangan", label: "Kenangan", emoji: "💭", color: "#E8DDF8" },
  { value: "kencan", label: "Kencan", emoji: "🍰", color: "#F8DCE8" },
  { value: "liburan", label: "Liburan", emoji: "🏖️", color: "#DDF0DE" },
  { value: "tanggal_spesial", label: "Tanggal Spesial", emoji: "📅", color: "#FFF0D5" },
  { value: "anniversary", label: "Anniversary", emoji: "💞", color: "#F4B6C8" },
  { value: "ulang_tahun", label: "Ulang Tahun", emoji: "🎂", color: "#C7D9F5" },
  { value: "lainnya", label: "Lainnya", emoji: "🎀", color: "#EFE6F5" },
];

export const MEMORY_CATEGORY_MAP = Object.fromEntries(MEMORY_CATEGORIES.map((c) => [c.value, c])) as Record<MemoryCategory, (typeof MEMORY_CATEGORIES)[number]>;

export const MEMORY_OBJECTS: { type: MemoryObjectType; label: string; emoji: string; description: string; zone: "garden" | "memory_room" }[] = [
  { type: "tree", label: "Pohon Kenangan", emoji: "🌳", description: "Pohon yang tumbuh dari satu kenangan indah.", zone: "garden" },
  { type: "fountain", label: "Air Mancur", emoji: "⛲", description: "Air mancur yang memantulkan cerita kalian.", zone: "garden" },
  { type: "flower", label: "Bunga Kenangan", emoji: "🌷", description: "Sekuntum bunga untuk setiap momen manis.", zone: "garden" },
  { type: "bench", label: "Bangku Kenangan", emoji: "🪑", description: "Tempat duduk untuk mengenang hari indah.", zone: "garden" },
  { type: "mailbox", label: "Kotak Surat", emoji: "📮", description: "Menyimpan surat dan pesan pribadi.", zone: "garden" },
  { type: "monument", label: "Monumen Kecil", emoji: "🏛️", description: "Monumen mungil untuk momen istimewa.", zone: "garden" },
  { type: "photo_frame", label: "Bingkai Foto", emoji: "🖼️", description: "Pajang foto asli di Memory Room.", zone: "memory_room" },
];

export const MEMORY_OBJECT_MAP = Object.fromEntries(MEMORY_OBJECTS.map((o) => [o.type, o])) as Record<MemoryObjectType, (typeof MEMORY_OBJECTS)[number]>;

export const REACTION_EMOJIS = ["💗", "🥰", "🥹", "😍", "🌸", "✨", "😂"];

// ── Pets ─────────────────────────────────────────────────────────────────────
export const PET_SPECIES: { value: PetSpecies; label: string; emoji: string; colors: string[]; description: string }[] = [
  { value: "cat", label: "Kucing", emoji: "🐱", colors: ["#FFF0D5", "#E8C9A8", "#B9B0C4", "#FFFFFF", "#5C4A58", "#F4B6C8"], description: "Manja, suka tidur di sofa, dan mendengkur pelan." },
  { value: "dog", label: "Anjing", emoji: "🐶", colors: ["#E8C9A8", "#FFF0D5", "#FFFFFF", "#B98E6A", "#5C4A58", "#C7D9F5"], description: "Setia, suka bermain bola, dan selalu ceria." },
  { value: "rabbit", label: "Kelinci", emoji: "🐰", colors: ["#FFFFFF", "#F8DCE8", "#E8DDF8", "#E8C9A8", "#DDF0DE"], description: "Lembut, suka wortel, dan melompat-lompat gemas." },
];

export const PET_ACCESSORIES: { value: PetAccessory; label: string; emoji: string }[] = [
  { value: "none", label: "Tanpa Aksesori", emoji: "➖" },
  { value: "ribbon", label: "Pita", emoji: "🎀" },
  { value: "bell", label: "Lonceng", emoji: "🔔" },
  { value: "scarf", label: "Syal", emoji: "🧣" },
  { value: "flower", label: "Bunga", emoji: "🌸" },
  { value: "glasses", label: "Kacamata", emoji: "🕶️" },
];

export const PET_ACTIONS = [
  { action: "feed", label: "Beri Makan", emoji: "🍖", cost: 5, description: "Kenyang +24" },
  { action: "play", label: "Ajak Bermain", emoji: "🎾", cost: 0, description: "Senang +18, Bersih -6" },
  { action: "pet", label: "Belai", emoji: "🤍", cost: 0, description: "Senang +8" },
  { action: "bathe", label: "Bersihkan", emoji: "🛁", cost: 4, description: "Bersih +26" },
  { action: "walk", label: "Ajak Jalan-jalan", emoji: "🦮", cost: 0, description: "Senang +14, Kenyang -6" },
  { action: "follow", label: "Ikuti Aku", emoji: "🐾", cost: 0, description: "Hewan mengikutimu" },
] as const;

export const PET_ADOPTION_FEE = 80;

export function petMood(pet: Pick<Pet, "hunger" | "happiness" | "cleanliness">): { label: string; emoji: string } {
  const avg = (pet.hunger + pet.happiness + pet.cleanliness) / 3;
  if (avg >= 80) return { label: "Sangat Bahagia", emoji: "🥰" };
  if (avg >= 60) return { label: "Bahagia", emoji: "😊" };
  if (avg >= 40) return { label: "Biasa Saja", emoji: "🙂" };
  if (avg >= 20) return { label: "Kurang Diperhatikan", emoji: "🥺" };
  return { label: "Sedih", emoji: "😢" };
}

// ── World defaults ───────────────────────────────────────────────────────────
export const DEFAULT_WORLD: Omit<WorldConfig, "id" | "coupleId" | "updatedAt"> = {
  name: "Little Us Cottage",
  theme: "sakura",
  weather: "petals",
  floorColor: "#FBE8EF",
  wallColor: "#FFF8F2",
  gardenStyle: "classic",
};

export const WORLD_THEMES: { value: WorldConfig["theme"]; label: string; emoji: string; sky: string; grass: string; accent: string }[] = [
  { value: "sakura", label: "Sakura", emoji: "🌸", sky: "#FBE3EC", grass: "#B9DFC4", accent: "#F4B6C8" },
  { value: "lavender", label: "Lavender", emoji: "💜", sky: "#EAE0FA", grass: "#C4D9C9", accent: "#C7B2EC" },
  { value: "mint", label: "Mint", emoji: "🍃", sky: "#DFF3EE", grass: "#A9DDB8", accent: "#A8D8C0" },
  { value: "sunset", label: "Sunset", emoji: "🌇", sky: "#FFE1CC", grass: "#C6D6A8", accent: "#F7B28A" },
];

export const WEATHER_OPTIONS: { value: WorldConfig["weather"]; label: string; emoji: string }[] = [
  { value: "sunny", label: "Cerah", emoji: "☀️" },
  { value: "cloudy", label: "Berawan", emoji: "☁️" },
  { value: "petals", label: "Kelopak Sakura", emoji: "🌸" },
  { value: "stars", label: "Malam Berbintang", emoji: "✨" },
];

export const STARTER_FURNITURE: string[] = ["sofa_cloud", "coffee_table", "rug_heart"];

// ── Gift helpers ─────────────────────────────────────────────────────────────
export function defaultGiftCustomization(catalogId: string): Omit<GiftCustomization, "giftId"> {
  const item = GIFT_CATALOG[catalogId];
  return normalizeCustomization(
    {
      color: item?.defaultColor ?? "#F8DCE8",
      accessory: item?.defaultAccessory ?? "Heart Ribbon",
      ribbonColor: "#E98FAE",
      charm: "Heart",
      engraving: "",
      scale: 1,
    },
    item,
  );
}

// ── Reminders ────────────────────────────────────────────────────────────────
function toUtcDate(dateStr: string): Date {
  const [y, m, d] = dateStr.split("-").map((n) => parseInt(n, 10));
  return new Date(Date.UTC(y || 2026, (m || 1) - 1, d || 1));
}

function startOfUtcDay(date: Date): Date {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
}

/** Next annual occurrence of a YYYY-MM-DD date, in UTC, plus days until then. */
export function nextAnnualOccurrence(dateStr: string, now = new Date()): { nextDate: string; daysUntil: number; years: number | null } | null {
  if (!dateStr) return null;
  const orig = toUtcDate(dateStr);
  if (Number.isNaN(orig.getTime())) return null;
  const today = startOfUtcDay(now);
  const month = orig.getUTCMonth();
  const day = orig.getUTCDate();
  let next = new Date(Date.UTC(today.getUTCFullYear(), month, day));
  if (next.getTime() < today.getTime()) next = new Date(Date.UTC(today.getUTCFullYear() + 1, month, day));
  const daysUntil = Math.round((next.getTime() - today.getTime()) / 86400000);
  const years = next.getUTCFullYear() - orig.getUTCFullYear();
  return { nextDate: next.toISOString().slice(0, 10), daysUntil, years: years > 0 ? years : null };
}

/** Upcoming anniversaries & special dates within `withinDays`. */
export function buildReminders(
  couple: Pick<Couple, "anniversaryDate" | "togetherSince"> | null,
  memories: Memory[],
  withinDays = 60,
  now = new Date(),
): Reminder[] {
  const reminders: Reminder[] = [];
  if (couple?.togetherSince) {
    const occ = nextAnnualOccurrence(couple.togetherSince, now);
    if (occ && occ.daysUntil <= withinDays) {
      reminders.push({
        id: "together-since",
        title: occ.years ? `${occ.years} tahun bersama` : "Hari jadi hubungan",
        date: occ.nextDate,
        originalDate: couple.togetherSince,
        daysUntil: occ.daysUntil,
        years: occ.years,
        kind: "anniversary",
        emoji: "💞",
      });
    }
  }
  if (couple?.anniversaryDate) {
    const occ = nextAnnualOccurrence(couple.anniversaryDate, now);
    if (occ && occ.daysUntil <= withinDays) {
      reminders.push({
        id: "anniversary",
        title: occ.years ? `Anniversary ke-${occ.years}` : "Anniversary",
        date: occ.nextDate,
        originalDate: couple.anniversaryDate,
        daysUntil: occ.daysUntil,
        years: occ.years,
        kind: "anniversary",
        emoji: "💍",
      });
    }
  }
  for (const m of memories) {
    if (!["tanggal_spesial", "anniversary", "ulang_tahun"].includes(m.category)) continue;
    const occ = nextAnnualOccurrence(m.eventDate, now);
    if (!occ || occ.daysUntil > withinDays) continue;
    if (m.id === "anniversary" || m.id === "together-since") continue;
    reminders.push({
      id: `memory-${m.id}`,
      title: m.title,
      date: occ.nextDate,
      originalDate: m.eventDate,
      daysUntil: occ.daysUntil,
      years: occ.years,
      kind: m.category === "ulang_tahun" ? "birthday" : "special_date",
      emoji: m.category === "ulang_tahun" ? "🎂" : "📅",
      memoryId: m.id,
    });
  }
  return reminders.sort((a, b) => a.daysUntil - b.daysUntil);
}

export function daysTogether(since: string | null | undefined, now = new Date()): number | null {
  if (!since) return null;
  const start = toUtcDate(since);
  const today = startOfUtcDay(now);
  return Math.max(0, Math.round((today.getTime() - start.getTime()) / 86400000));
}

export function formatDateId(dateStr: string | null | undefined, opts: Intl.DateTimeFormatOptions = { day: "numeric", month: "long", year: "numeric" }): string {
  if (!dateStr) return "-";
  const d = new Date(dateStr.length <= 10 ? `${dateStr}T00:00:00Z` : dateStr);
  if (Number.isNaN(d.getTime())) return dateStr;
  return new Intl.DateTimeFormat("id-ID", { ...opts, timeZone: "UTC" }).format(d);
}

export function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

export function timeAgo(ts: number | string, now = Date.now()): string {
  const t = typeof ts === "string" ? new Date(ts).getTime() : ts;
  const diff = Math.max(0, now - t);
  const min = Math.floor(diff / 60000);
  if (min < 1) return "baru saja";
  if (min < 60) return `${min} menit lalu`;
  const hours = Math.floor(min / 60);
  if (hours < 24) return `${hours} jam lalu`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days} hari lalu`;
  return formatDateId(new Date(t).toISOString().slice(0, 10));
}

// ── Validation helpers used by both client & server ──────────────────────────
export const LIMITS = {
  displayName: { min: 2, max: 24 },
  coupleName: { min: 2, max: 32 },
  characterName: { min: 1, max: 16 },
  memoryTitle: { min: 1, max: 80 },
  memoryDescription: { max: 2000 },
  giftName: { min: 1, max: 60 },
  giftMessage: { max: 500 },
  giftStory: { max: 2000 },
  chatMessage: { max: 160 },
  comment: { max: 300 },
  petName: { min: 1, max: 14 },
  uploadBytes: 25 * 1024 * 1024,
  audioBytes: 15 * 1024 * 1024,
  maxAssetsPerMemory: 6,
} as const;

export const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif", "image/heic", "image/heif"];
export const ALLOWED_VIDEO_TYPES = ["video/mp4", "video/webm", "video/quicktime"];
export const ALLOWED_AUDIO_TYPES = ["audio/webm", "audio/mpeg", "audio/mp4", "audio/wav", "audio/x-wav", "audio/ogg", "audio/m4a", "audio/x-m4a"];
export const ALLOWED_MEDIA_TYPES = [...ALLOWED_IMAGE_TYPES, ...ALLOWED_VIDEO_TYPES, ...ALLOWED_AUDIO_TYPES];

export function mediaKindFromMime(mime: string): "photo" | "video" | "audio" | null {
  if (ALLOWED_IMAGE_TYPES.includes(mime)) return "photo";
  if (ALLOWED_VIDEO_TYPES.includes(mime)) return "video";
  if (ALLOWED_AUDIO_TYPES.includes(mime)) return "audio";
  return null;
}

export function safeJsonParse<T>(value: string | null | undefined, fallback: T): T {
  if (!value) return fallback;
  try {
    return JSON.parse(value) as T;
  } catch {
    return fallback;
  }
}

export function initials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("") || "♡";
}

export function formatCoins(n: number): string {
  return new Intl.NumberFormat("id-ID").format(Math.max(0, Math.round(n)));
}

/** Client-side helper: build the full furniture snapshot list from DB rows. */
export function toFurnitureSnapshot(item: FurnitureItem): FurnitureSnapshot {
  return {
    id: item.id,
    catalogId: item.catalogId,
    name: item.name,
    room: item.room,
    x: item.x,
    y: item.y,
    z: item.z,
    rotation: item.rotation,
    color: item.color,
    placed: item.placed,
    updatedAt: item.updatedAt,
  };
}

export type { GardenPlot };
