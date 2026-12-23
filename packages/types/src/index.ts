// ─────────────────────────────────────────────────────────────────────────────
// Little Us — shared domain types
// These types are used by the web app, the game server, and the shared package.
// ─────────────────────────────────────────────────────────────────────────────

export type ID = string;
export type ISODate = string;

// ── Auth & profiles ──────────────────────────────────────────────────────────
export interface Profile {
  id: ID;
  email: string;
  displayName: string;
  avatarColor: string;
  createdAt: ISODate;
}

export interface Couple {
  id: ID;
  name: string;
  inviteCode: string;
  createdBy: ID;
  coins: number;
  anniversaryDate: string | null;
  togetherSince: string | null;
  createdAt: ISODate;
}

export interface CoupleMember {
  id: ID;
  coupleId: ID;
  userId: ID;
  slot: 1 | 2;
  role: "owner" | "partner";
  joinedAt: ISODate;
  displayName?: string;
  email?: string;
  avatarColor?: string;
  online?: boolean;
}

export interface AuthResponse {
  token: string;
  profile: Profile;
  couple: Couple | null;
  bootstrap: BootstrapResponse;
}

// ── Character ────────────────────────────────────────────────────────────────
export type BodyType = "petite" | "standard" | "tall";
export type EyeShape = "round" | "sleepy" | "sparkle" | "happy";
export type HairStyle = "short" | "bob" | "long" | "twin" | "bun" | "wavy" | "ponytail";
export type TopStyle = "sweater" | "hoodie" | "tee" | "dress" | "cardigan" | "overalls" | "pajamas" | "summer" | "seasonal";
export type BottomStyle = "pants" | "skirt" | "shorts";
export type ShoesStyle = "sneakers" | "boots" | "maryjanes" | "slippers";
export type AccessoryStyle = "none" | "glasses" | "ribbon" | "headphones" | "flower" | "cap";
export type ExpressionStyle = "smile" | "blush" | "wink" | "sleepy" | "pout" | "joy";
export type CharacterModelKind = "classic" | "boy" | "girl";

export interface CharacterLook {
  name: string;
  modelKind: CharacterModelKind;
  bodyType: BodyType;
  skinColor: string;
  eyeShape: EyeShape;
  eyeColor: string;
  hairStyle: HairStyle;
  hairColor: string;
  topStyle: TopStyle;
  topColor: string;
  bottomStyle: BottomStyle;
  bottomColor: string;
  shoesStyle: ShoesStyle;
  shoesColor: string;
  accessory: AccessoryStyle;
  expression: ExpressionStyle;
  coupleOutfit: boolean;
  coupleColor: string;
}

export interface Character extends CharacterLook {
  id: ID;
  userId: ID;
  coupleId: ID;
  updatedAt: ISODate;
  equipped?: EquippedGift[];
}

// ── Gifts (needed by characters for wearable rendering) ──────────────────────
export type GiftCategory = "wearable" | "display";
export type WearableSlot = "neck" | "wrist" | "finger" | "hair" | "charm";

export interface GiftCatalogItem {
  id: string;
  slug: string;
  name: string;
  category: GiftCategory;
  modelType: GiftModelType;
  description: string;
  baseColors: string[];
  accessories: string[];
  defaultAccessory: string;
  defaultColor: string;
  wearableSlot: WearableSlot | null;
  rarity: "common" | "special" | "treasure";
}

export type GiftModelType =
  | "teddy"
  | "bunny_plush"
  | "bouquet"
  | "gift_box"
  | "ring"
  | "necklace"
  | "bracelet"
  | "watch"
  | "keychain"
  | "letter"
  | "music_box"
  | "hair_clip"
  | "photo_frame"
  | "mug";

export interface EquippedGift {
  giftId: ID;
  name: string;
  modelType: GiftModelType;
  color: string;
  accessory: string;
  slot: WearableSlot;
}

// ── World ────────────────────────────────────────────────────────────────────
export type RoomZone =
  | "living"
  | "bedroom"
  | "kitchen"
  | "bathroom"
  | "garden"
  | "balcony"
  | "memory_room";

export interface WorldConfig {
  id: ID;
  coupleId: ID;
  name: string;
  theme: "sakura" | "lavender" | "mint" | "sunset";
  weather: "sunny" | "cloudy" | "petals" | "stars";
  floorColor: string;
  wallColor: string;
  gardenStyle: "classic" | "wild" | "zen";
  updatedAt: ISODate;
}

export interface FurnitureItem {
  id: ID;
  coupleId: ID;
  catalogId: string;
  name: string;
  room: RoomZone;
  x: number;
  y: number;
  z: number;
  rotation: number;
  color: string;
  placed: boolean;
  createdBy: ID;
  createdAt: ISODate;
  updatedAt: ISODate;
}

// ── Pets ─────────────────────────────────────────────────────────────────────
export type PetSpecies = "cat" | "dog" | "rabbit";
export type PetAccessory = "none" | "ribbon" | "bell" | "scarf" | "flower" | "glasses";

export interface Pet {
  id: ID;
  coupleId: ID;
  species: PetSpecies;
  name: string;
  color: string;
  accessory: PetAccessory;
  hunger: number;
  happiness: number;
  cleanliness: number;
  room: RoomZone;
  x: number;
  z: number;
  followingUserId: ID | null;
  lastInteractionAt: ISODate | null;
  createdBy: ID;
  createdAt: ISODate;
  updatedAt: ISODate;
}

export interface InventoryItem {
  id: ID;
  coupleId: ID;
  itemType: "fish" | "flower" | "seed" | "fish_food" | "pet_treat";
  itemKey: string;
  quantity: number;
  updatedAt: ISODate;
}

// ── Memories ─────────────────────────────────────────────────────────────────
export type MemoryCategory =
  | "kenangan"
  | "liburan"
  | "kencan"
  | "tanggal_spesial"
  | "anniversary"
  | "ulang_tahun"
  | "lainnya";

export type MemoryAssetKind = "photo" | "video" | "audio";
export type MemoryObjectType = "tree" | "fountain" | "flower" | "bench" | "mailbox" | "monument" | "photo_frame";

export interface MemoryAsset {
  id: ID;
  memoryId: ID;
  coupleId: ID;
  kind: MemoryAssetKind;
  storagePath: string;
  mimeType: string;
  fileName: string;
  sizeBytes: number;
  durationSeconds: number | null;
  url: string;
  createdAt: ISODate;
}

export interface MemoryComment {
  id: ID;
  memoryId: ID;
  coupleId: ID;
  authorId: ID;
  authorName?: string;
  body: string;
  createdAt: ISODate;
}

export interface MemoryReaction {
  id: ID;
  memoryId: ID;
  coupleId: ID;
  userId: ID;
  emoji: string;
  createdAt: ISODate;
}

export interface Memory {
  id: ID;
  coupleId: ID;
  title: string;
  description: string;
  personalMessage: string;
  eventDate: string;
  location: string;
  category: MemoryCategory;
  mood: string;
  createdBy: ID;
  authorName?: string;
  createdAt: ISODate;
  updatedAt: ISODate;
  assets: MemoryAsset[];
  comments: MemoryComment[];
  reactions: MemoryReaction[];
  objects?: MemoryObject[];
}

export interface MemoryObject {
  id: ID;
  coupleId: ID;
  memoryId: ID;
  objectType: MemoryObjectType;
  zone: "garden" | "memory_room";
  x: number;
  y: number;
  z: number;
  rotation: number;
  scale: number;
  label: string;
  createdAt: ISODate;
}

// ── Gifts ────────────────────────────────────────────────────────────────────
export interface GiftAsset {
  id: ID;
  giftId: ID;
  coupleId: ID;
  storagePath: string;
  mimeType: string;
  fileName: string;
  sizeBytes: number;
  url: string;
  createdAt: ISODate;
}

export interface GiftCustomization {
  giftId: ID;
  color: string;
  accessory: string;
  ribbonColor: string;
  charm: string | null;
  engraving: string | null;
  scale: number;
}

export interface Gift {
  id: ID;
  coupleId: ID;
  catalogId: string;
  catalogSlug?: string;
  catalogName?: string;
  category?: GiftCategory;
  modelType?: GiftModelType;
  name: string;
  givenDate: string;
  giverId: ID;
  receiverId: ID;
  giverName?: string;
  receiverName?: string;
  message: string;
  story: string;
  createdBy: ID;
  createdAt: ISODate;
  updatedAt: ISODate;
  assets: GiftAsset[];
  customization: GiftCustomization;
  placements: GiftPlacement[];
  equipment: GiftEquipment | null;
}

export interface GiftPlacement {
  id: ID;
  giftId: ID;
  coupleId: ID;
  room: RoomZone;
  x: number;
  y: number;
  z: number;
  rotation: number;
  createdAt: ISODate;
}

export interface GiftEquipment {
  id: ID;
  giftId: ID;
  coupleId: ID;
  userId: ID;
  slot: WearableSlot;
  createdAt: ISODate;
}

export interface GiftHistoryEntry {
  id: ID;
  giftId: ID;
  coupleId: ID;
  actorId: ID;
  actorName?: string;
  action: string;
  details: string;
  createdAt: ISODate;
}

export interface GiftInput {
  catalogId: string;
  name: string;
  givenDate: string;
  giverId: ID;
  receiverId: ID;
  message: string;
  story: string;
  customization: Omit<GiftCustomization, "giftId">;
}

// ── World & multiplayer snapshots ────────────────────────────────────────────
export type CharacterAnimation =
  | "idle"
  | "walk"
  | "run"
  | "sit"
  | "wave"
  | "dance"
  | "hug"
  | "hold_hands"
  | "kiss"
  | "jump"
  | "happy"
  | "sad"
  | "sleep"
  | "interact";

export type InteractionType = "wave" | "hug" | "hold_hands" | "dance" | "sit" | "kiss" | "follow";

export interface FurnitureSnapshot {
  id: ID;
  catalogId: string;
  name: string;
  room: RoomZone;
  x: number;
  y: number;
  z: number;
  rotation: number;
  color: string;
  placed: boolean;
  updatedAt: ISODate;
}

export interface WorldStateSnapshot {
  tick: number;
  coins: number;
  world: WorldConfig | null;
  players: Record<ID, PlayerSnapshot>;
  furniture: Record<ID, FurnitureSnapshot>;
  pets: Record<ID, Pet>;
  memoryObjects: Record<ID, MemoryObject>;
  giftPlacements: Record<ID, GiftPlacement>;
  minigame: MinigameRoomState;
}

export interface PlayerSnapshot {
  userId: ID;
  coupleId: ID;
  name: string;
  x: number;
  y: number;
  z: number;
  rotation: number;
  animation: CharacterAnimation;
  online: boolean;
  followingId: string;
  interaction: string;
  interactionWith: string;
  lookJson: string;
  equipmentJson: string;
}

export interface ChatMessage {
  id: string;
  userId: ID;
  name: string;
  text: string;
  at: number;
  kind?: "chat" | "emote" | "system";
}

export interface InteractionRequest {
  id: string;
  fromUserId: ID;
  fromName: string;
  targetUserId: ID;
  type: InteractionType;
  at: number;
}

// ── Mini-games ───────────────────────────────────────────────────────────────
export type MinigameType = "none" | "fishing" | "memory_match";

export type FishingParticipantStatus = "waiting" | "ready" | "bite" | "caught" | "missed";

export interface FishingState {
  phase: "idle" | "waiting" | "bite" | "result";
  round: number;
  participants: Record<ID, { name: string; status: FishingParticipantStatus; fishKey?: string; fishName?: string; fishEmoji?: string; reward?: number }>;
  startedBy: ID | null;
  roundStartedAt: number;
  biteAt: number;
  deadline: number;
  message: string;
}

export interface MemoryMatchCard {
  id: number;
  pairKey: string;
  emoji: string;
  label: string;
  matched: boolean;
  matchedBy: ID | null;
}

export interface MemoryMatchState {
  phase: "idle" | "playing" | "finished";
  cards: MemoryMatchCard[];
  flipped: number[];
  scores: Record<ID, number>;
  names: Record<ID, string>;
  turn: ID | null;
  startedBy: ID | null;
  winner: ID | null;
  message: string;
  lockUntil: number;
}

export type GardenStage = "empty" | "sprout" | "bud" | "bloom";

export interface GardenPlot {
  id: number;
  stage: GardenStage;
  flowerKey: string | null;
  flowerName: string | null;
  flowerEmoji: string | null;
  plantedBy: ID | null;
  plantedAt: number;
  readyAt: number;
  wateredBy: ID[];
}

export interface GardenState {
  plots: GardenPlot[];
}

export interface MinigameRoomState {
  active: MinigameType;
  fishing: FishingState | null;
  match: MemoryMatchState | null;
  garden: GardenState;
}

export interface FishDefinition {
  key: string;
  name: string;
  emoji: string;
  rarity: "common" | "uncommon" | "rare" | "legendary";
  minWeight: number;
  reward: number;
  chance: number;
}

export interface FlowerDefinition {
  key: string;
  name: string;
  emoji: string;
  growSeconds: number;
  reward: number;
  seedPrice: number;
}

// ── Notifications / reminders ────────────────────────────────────────────────
export interface Reminder {
  id: string;
  title: string;
  date: string; // YYYY-MM-DD (next occurrence)
  originalDate: string;
  daysUntil: number;
  years: number | null;
  kind: "anniversary" | "special_date" | "birthday" | "memory";
  emoji: string;
  memoryId?: ID;
}

// ── API payloads ─────────────────────────────────────────────────────────────
export interface BootstrapResponse {
  profile: Profile;
  couple: Couple | null;
  members: CoupleMember[];
  character: Character | null;
  world: WorldConfig | null;
  furniture: FurnitureItem[];
  pets: Pet[];
  inventory: InventoryItem[];
  memories: Memory[];
  memoryObjects: MemoryObject[];
  gifts: Gift[];
  giftCatalog: GiftCatalogItem[];
  giftHistory: GiftHistoryEntry[];
  fishCatalog: FishDefinition[];
  flowerCatalog: FlowerDefinition[];
  reminders: Reminder[];
}

export interface ChatMessageEvent extends ChatMessage {}
