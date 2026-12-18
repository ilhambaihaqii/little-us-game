import { Client, Room, ServerError } from "@colyseus/core";
import type { AuthUser } from "../middleware/auth.js";
import { verifyToken } from "../middleware/auth.js";
import {
  FurnitureState,
  GiftPlacementState,
  MemoryObjectState,
  PetState,
  PlayerState,
  WorldState,
} from "../schemas/WorldState.js";
import { roomRegistry } from "../roomRegistry.js";
import * as store from "../store.js";
import { validateMove, normalizeAngle } from "../systems/MovementSystem.js";
import { createIdleFishing, finishFishingRound, joinFishing, reelFishing, triggerBite } from "../systems/FishingSystem.js";
import { createIdleMatch, createMatch, flipCard, resolveLock } from "../systems/MemoryMatchSystem.js";
import { harvestPlot, plantFlower, resetPlot, tickGarden, waterPlot } from "../systems/GardenSystem.js";
import {
  EMOJIS,
  FISH_CATALOG,
  FLOWER_CATALOG,
  FURNITURE_BY_ID,
  INTERACTIONS,
  LIMITS,
  PET_ACCESSORIES,
  PET_ACTIONS,
  PET_SPECIES,
  WORLD_BOUNDS,
  WORLD_THEMES,
  clamp,
  clampToWorld,
  emptyMinigameState,
  zoneAt,
} from "@little-us/shared";
import type {
  CharacterAnimation,
  CharacterLook,
  ChatMessage,
  EquippedGift,
  FishingState,
  FurnitureItem,
  FurnitureSnapshot,
  GardenPlot,
  GiftPlacement,
  InteractionRequest,
  InteractionType,
  MemoryMatchState,
  MemoryObject,
  MinigameRoomState,
  Pet,
  PetAccessory,
  PlayerSnapshot,
  RoomZone,
  WorldConfig,
} from "@little-us/types";

const ROOM_ZONES: RoomZone[] = ["living", "bedroom", "kitchen", "bathroom", "garden", "balcony", "memory_room"];
const HELD_INTERACTIONS: InteractionType[] = ["hug", "hold_hands", "dance", "sit", "kiss"];
const CONSENT_INTERACTIONS: InteractionType[] = ["hug", "hold_hands", "dance", "sit", "kiss", "follow"];
const PAIR_ANIMATION: Record<string, CharacterAnimation> = {
  hug: "hug",
  hold_hands: "hold_hands",
  dance: "dance",
  sit: "sit",
  kiss: "kiss",
};
const PAIR_SEPARATION: Record<string, number> = { hug: 0.95, kiss: 0.82, dance: 1.35, sit: 1.0, hold_hands: 1.1 };
// Pet stat decay: 1 point per 2 minutes while the room is active, 1 point per 15 minutes offline (max 30).
const PET_DECAY_TICKS = 480;
const PET_OFFLINE_DECAY_MINUTES = 15;
const PET_OFFLINE_DECAY_CAP = 30;

interface MoveTrack {
  x: number;
  z: number;
  lastMoveAt: number;
  lastChatAt: number;
  lastEmoteAt: number;
  waveUntil: number;
}

export class WorldRoom extends Room<WorldState> {
  maxClients = 2;
  autoDispose = false;
  state = new WorldState();

  private coupleId = "";
  private expiryTimer: NodeJS.Timeout | null = null;
  private fishingTimers: NodeJS.Timeout[] = [];
  private minigame: MinigameRoomState = emptyMinigameState();
  private moves = new Map<string, MoveTrack>();
  private clientsByUser = new Map<string, Client>();
  private chatLog: ChatMessage[] = [];
  private pendingInteractions = new Map<string, InteractionRequest>();
  private interactionAnchors = new Map<string, { x: number; z: number }>();
  private tickCounter = 0;
  private statsCounter = 0;
  private gardenCounter = 0;
  private emptyTicks = 0;
  private disposed = false;
  private hadClients = false;

  onCreate(options: { coupleId?: string }): void {
    this.coupleId = String(options?.coupleId || "");
    if (!this.coupleId) throw new ServerError(400, "coupleId wajib diisi.");
    const couple = store.getCoupleById(this.coupleId);
    if (!couple) throw new ServerError(404, "Dunia pasangan tidak ditemukan.");

    this.state.coins = couple.coins;
    const world = store.ensureWorld(this.coupleId);
    this.state.worldJson = JSON.stringify(world);

    for (const item of store.listFurniture(this.coupleId)) this.state.furniture.set(item.id, this.toFurnitureState(item));
    const nowMs = Date.now();
    for (const pet of store.listPets(this.coupleId)) {
      // Gentle offline decay: -1 point per 15 minutes away from the world, capped at 30 points,
      // so pets miss their humans a little but are never hopelessly sad when the couple returns.
      const last = pet.lastInteractionAt ? Date.parse(pet.lastInteractionAt) : nowMs;
      const minutesAway = Number.isFinite(last) ? Math.max(0, (nowMs - last) / 60000) : 0;
      const decay = Math.min(PET_OFFLINE_DECAY_CAP, Math.floor(minutesAway / PET_OFFLINE_DECAY_MINUTES));
      if (decay > 0) {
        const updated = store.updatePet(pet.id, {
          hunger: Math.max(10, pet.hunger - decay),
          happiness: Math.max(10, pet.happiness - decay),
          cleanliness: Math.max(10, pet.cleanliness - decay),
          lastInteractionAt: new Date(nowMs).toISOString(),
        });
        if (updated) Object.assign(pet, updated);
      }
      this.state.pets.set(pet.id, this.toPetState(pet));
    }
    for (const obj of store.listMemoryObjects(this.coupleId)) this.state.memoryObjects.set(obj.id, this.toMemoryObjectState(obj));
    for (const gift of store.listGifts(this.coupleId)) {
      for (const p of gift.placements) this.state.giftPlacements.set(p.id, this.toGiftPlacementState(p));
    }

    this.minigame = { active: "none", fishing: null, match: null, garden: store.getGardenState(this.coupleId) };
    this.syncMinigame();
    // NOTE: the room is registered in roomRegistry on the first successful onJoin(),
    // not here. Matchmaker may instantiate a room that then fails onAuth (e.g. an
    // outsider guessing a coupleId); such ghost rooms must never shadow the live room.
    this.registerHandlers();

    this.expiryTimer = setInterval(() => this.heartbeat(), 250);
  }

  private registerHandlers(): void {
    const handle = <T>(type: string, fn: (userId: string, message: T, client: Client) => void) => {
      this.onMessage(type, (client, message: T) => {
        const userId = this.userIdFor(client);
        if (!userId) return;
        try {
          fn(userId, message, client);
        } catch (err: any) {
          if (err?.status && err.status < 500) this.toast(client, "error", err.message);
          else {
            console.error(`[room:${this.coupleId}] handler ${type} failed`, err);
            this.toast(client, "error", "Terjadi kesalahan kecil. Coba lagi ya.");
          }
        }
      });
    };

    handle<any>("move", (userId, msg) => this.handleMove(userId, msg));
    handle<any>("chat", (userId, msg) => this.handleChat(userId, msg));
    handle<any>("emote", (userId, msg) => this.handleEmote(userId, msg));
    handle<any>("interaction:request", (userId, msg) => this.handleInteractionRequest(userId, msg));
    handle<any>("interaction:respond", (userId, msg) => this.handleInteractionResponse(userId, msg));
    handle<any>("interaction:cancel", (userId) => this.cancelInteraction(userId, true));
    handle<any>("furniture:buy", (userId, msg, client) => this.handleFurnitureBuy(userId, msg, client));
    handle<any>("furniture:update", (userId, msg) => this.handleFurnitureUpdate(userId, msg));
    handle<any>("pet:action", (userId, msg) => this.handlePetAction(userId, msg));
    handle<any>("pet:customize", (userId, msg) => this.handlePetCustomize(userId, msg));
    handle<any>("memory_object:update", (userId, msg) => this.handleMemoryObjectUpdate(userId, msg));
    handle<any>("fishing:join", (userId) => this.handleFishingJoin(userId));
    handle<any>("fishing:reel", (userId) => this.handleFishingReel(userId));
    handle<any>("match:start", (userId) => this.handleMatchStart(userId));
    handle<any>("match:flip", (userId, msg) => this.handleMatchFlip(userId, msg));
    handle<any>("match:end", (userId) => this.handleMatchEnd(userId));
    handle<any>("garden:plant", (userId, msg) => this.handleGardenPlant(userId, msg));
    handle<any>("garden:water", (userId, msg) => this.handleGardenWater(userId, msg));
    handle<any>("garden:harvest", (userId, msg) => this.handleGardenHarvest(userId, msg));
    handle<any>("ping", (_userId, _msg, client) => client.send("pong", { at: Date.now() }));
  }

  // ── Auth & lifecycle ────────────────────────────────────────────────────────
  onAuth(client: Client, options: { token?: string; coupleId?: string }): any {
    if (!options?.token) throw new ServerError(401, "Token diperlukan.");
    const user = verifyToken(options.token);
    if (!user) throw new ServerError(401, "Token tidak valid atau sudah kedaluwarsa.");
    const membership = store.getMembership(user.id);
    if (!membership || membership.coupleId !== this.coupleId) {
      throw new ServerError(403, "Kamu bukan anggota dunia ini.");
    }
    const profile = store.getProfileById(user.id);
    if (!profile) throw new ServerError(401, "Akun tidak ditemukan.");
    if (this.clientsByUser.has(user.id) && this.clientsByUser.get(user.id)!.sessionId !== client.sessionId) {
      // A fresh tab takes over the seat; the old socket is closed below in onJoin.
    }
    (client as any).__authUser = user;
    return { userId: user.id };
  }

  onJoin(client: Client, _options: any, auth?: { userId?: string }): void {
    const user = ((client as any).__authUser as AuthUser | undefined) ?? (auth?.userId ? { id: auth.userId, email: "" } : undefined);
    if (!user) {
      client.leave(4001);
      return;
    }
    const userId = user.id;
    const previous = this.clientsByUser.get(userId);
    // Register the new socket first so the old socket's onLeave is ignored as stale.
    this.clientsByUser.set(userId, client);
    this.hadClients = true;
    roomRegistry.register(this.coupleId, this);
    if (previous && previous.sessionId !== client.sessionId) {
      this.toast(previous, "info", "Kamu membuka Little Us di perangkat lain.");
      try {
        previous.leave(4002);
      } catch {
        /* ignore */
      }
    }
    this.emptyTicks = 0;

    let player = this.state.players.get(userId);
    if (!player) {
      player = new PlayerState();
      player.userId = userId;
      player.coupleId = this.coupleId;
      const partner = [...this.state.players.values()].find((p) => p.userId !== userId);
      const offset = partner ? 1.25 : 0;
      const baseX = clamp((partner?.x ?? 0) + offset, WORLD_BOUNDS.minX + 1, WORLD_BOUNDS.maxX - 1);
      player.x = partner ? baseX : 0.2;
      player.z = 3.3;
      player.rotation = Math.PI;
      player.animation = "idle";
      player.online = true;
      this.state.players.set(userId, player);
    } else {
      player.online = true;
      player.interaction = "";
      player.interactionWith = "";
      player.followingId = "";
      player.animation = "idle";
    }
    const profile = store.getProfileById(userId);
    const look = store.getCharacter(userId);
    player.name = profile?.displayName ?? "Pemain";
    player.lookJson = JSON.stringify(look ?? {});
    player.equipmentJson = JSON.stringify(store.getEquippedGiftsForUser(userId));
    this.moves.set(userId, { x: player.x, z: player.z, lastMoveAt: Date.now(), lastChatAt: 0, lastEmoteAt: 0, waveUntil: 0 });

    // If a match is running, newcomers join the scoreboard with 0 points.
    if (this.minigame.active === "memory_match" && this.minigame.match?.phase === "playing") {
      this.minigame.match.scores[userId] = this.minigame.match.scores[userId] ?? 0;
      this.minigame.match.names[userId] = player.name;
      if (!this.minigame.match.turn) this.minigame.match.turn = userId;
      this.syncMinigame();
    }

    client.send("welcome", { userId, coupleId: this.coupleId, serverTime: Date.now(), chat: this.chatLog });
    this.broadcast("toast", { kind: "info", message: `${player.name} masuk ke dunia.`, except: undefined });
    this.pushSystemChat(`${player.name} masuk ke dunia. 💗`);
    this.broadcastPresence();
  }

  async onLeave(client: Client, consented?: boolean): Promise<void> {
    const userId = this.userIdFor(client);
    if (!userId) return;
    this.clientsByUser.delete(userId);
    const player = this.state.players.get(userId);
    if (!player) return;
    player.online = false;

    if (consented) {
      this.removePlayer(userId);
      return;
    }
    // Unexpected disconnect: hold the seat for a short grace period.
    this.broadcastPresence();
    this.pushSystemChat(`${player.name} terputus. Menunggu koneksi kembali...`);
    try {
      const reconnected = await this.allowReconnection(client, 25);
      const p = this.state.players.get(userId);
      if (p && !this.disposed) {
        p.online = true;
        this.clientsByUser.set(userId, reconnected);
        this.broadcastPresence();
        this.pushSystemChat(`${p.name} tersambung kembali. ✨`);
      }
    } catch {
      if (!this.disposed) this.removePlayer(userId);
    }
  }

  onDispose(): void {
    this.disposed = true;
    if (this.expiryTimer) clearInterval(this.expiryTimer);
    for (const t of this.fishingTimers) clearTimeout(t);
    this.fishingTimers = [];
    // Persist pet positions computed by the room simulation. Ghost rooms (created by a
    // failed onAuth, or superseded by a newer room for the same couple) must not write.
    if (this.hadClients && roomRegistry.get(this.coupleId) === this) {
      try {
        for (const pet of this.state.pets.values()) {
          store.updatePet(pet.id, { x: pet.x, z: pet.z, room: pet.room as RoomZone, followingUserId: pet.followingUserId || null });
        }
      } catch (err) {
        console.error("[room] failed persisting pets on dispose", err);
      }
    }
    roomRegistry.unregister(this.coupleId, this);
  }

  private removePlayer(userId: string): void {
    const player = this.state.players.get(userId);
    const name = player?.name || "Pemain";
    // Release any held interactions and pending requests.
    this.cancelInteraction(userId, false);
    for (const [targetId, req] of [...this.pendingInteractions.entries()]) {
      if (targetId === userId || req.fromUserId === userId) this.pendingInteractions.delete(targetId);
    }
    for (const p of this.state.players.values()) {
      if (p.followingId === userId) {
        p.followingId = "";
        if (p.interaction === "follow") {
          p.interaction = "";
          p.interactionWith = "";
        }
      }
    }
    this.state.players.delete(userId);
    this.moves.delete(userId);
    this.interactionAnchors.delete(userId);
    this.handleMatchParticipantLeft(userId);
    if (this.minigame.fishing) {
      delete this.minigame.fishing.participants[userId];
      if (Object.keys(this.minigame.fishing.participants).length === 0 && (this.minigame.fishing.phase === "waiting" || this.minigame.fishing.phase === "bite")) {
        this.clearFishingTimers();
        this.minigame.fishing = null;
        if (this.minigame.active === "fishing") this.minigame.active = "none";
      }
      this.syncMinigame();
    }
    this.pushSystemChat(`${name} meninggalkan dunia.`);
    this.broadcastPresence();
  }

  // ── Helpers ─────────────────────────────────────────────────────────────────
  private userIdFor(client: Client): string | null {
    for (const [userId, c] of this.clientsByUser.entries()) if (c.sessionId === client.sessionId) return userId;
    return null;
  }

  private toast(client: Client, kind: "info" | "success" | "error", message: string): void {
    try {
      client.send("toast", { kind, message });
    } catch {
      /* client disconnected */
    }
  }

  private toastUser(userId: string, kind: "info" | "success" | "error", message: string): void {
    const client = this.clientsByUser.get(userId);
    if (client) this.toast(client, kind, message);
  }

  private announce(kind: "info" | "success" | "error", message: string): void {
    this.broadcast("toast", { kind, message });
  }

  private pushSystemChat(text: string): void {
    const msg: ChatMessage = { id: `sys-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, userId: "system", name: "Little Us", text, at: Date.now(), kind: "system" };
    this.chatLog.push(msg);
    if (this.chatLog.length > 50) this.chatLog.shift();
    this.broadcast("chat", msg);
  }

  private broadcastPresence(): void {
    this.broadcast("presence", { onlineUserIds: this.onlineUserIds() });
  }

  onlineUserIds(): string[] {
    return [...this.clientsByUser.keys()];
  }

  isUserOnline(userId: string): boolean {
    return this.clientsByUser.has(userId) && this.state.players.get(userId)?.online === true;
  }

  private toFurnitureState(item: FurnitureItem): FurnitureState {
    const s = new FurnitureState();
    Object.assign(s, {
      id: item.id, catalogId: item.catalogId, name: item.name, room: item.room, x: item.x, y: item.y, z: item.z,
      rotation: item.rotation, color: item.color, placed: item.placed, updatedAt: item.updatedAt,
    });
    return s;
  }

  private toPetState(pet: Pet): PetState {
    const s = new PetState();
    Object.assign(s, {
      id: pet.id, species: pet.species, name: pet.name, color: pet.color, accessory: pet.accessory, hunger: pet.hunger,
      happiness: pet.happiness, cleanliness: pet.cleanliness, room: pet.room, x: pet.x, z: pet.z,
      followingUserId: pet.followingUserId || "", lastInteractionAt: pet.lastInteractionAt || "", createdBy: pet.createdBy,
      createdAt: pet.createdAt, updatedAt: pet.updatedAt,
    });
    return s;
  }

  private toMemoryObjectState(obj: MemoryObject): MemoryObjectState {
    const s = new MemoryObjectState();
    Object.assign(s, {
      id: obj.id, coupleId: obj.coupleId, memoryId: obj.memoryId, objectType: obj.objectType, zone: obj.zone, x: obj.x, y: obj.y,
      z: obj.z, rotation: obj.rotation, scale: obj.scale, label: obj.label, createdAt: obj.createdAt,
    });
    return s;
  }

  private toGiftPlacementState(p: GiftPlacement): GiftPlacementState {
    const s = new GiftPlacementState();
    Object.assign(s, { id: p.id, giftId: p.giftId, coupleId: p.coupleId, room: p.room, x: p.x, y: p.y, z: p.z, rotation: p.rotation, createdAt: p.createdAt });
    return s;
  }

  private syncMinigame(): void {
    this.state.minigameJson = JSON.stringify(this.minigame);
  }

  // ── External sync API (called from REST routes) ─────────────────────────────
  notifyRefresh(scope: "gifts" | "memories" | "pets" | "inventory" | "bootstrap" | "world" | "characters"): void {
    this.broadcast("refresh", { scope });
  }

  updateCoins(coins: number): void {
    this.state.coins = coins;
  }

  refreshWorld(world: WorldConfig): void {
    this.state.worldJson = JSON.stringify(world);
    this.notifyRefresh("world");
  }

  updatePlayerLook(userId: string, look: CharacterLook): void {
    const p = this.state.players.get(userId);
    if (p) p.lookJson = JSON.stringify(look);
    this.pushSystemChat(`${p?.name || "Seseorang"} memperbarui penampilannya. ✨`);
    this.notifyRefresh("characters");
  }

  updatePlayerEquipment(userId: string, equipped: EquippedGift[]): void {
    const p = this.state.players.get(userId);
    if (p) p.equipmentJson = JSON.stringify(equipped);
  }

  addPetToState(pet: Pet): void {
    this.state.pets.set(pet.id, this.toPetState(pet));
    this.notifyRefresh("pets");
  }

  syncPetFromDb(pet: Pet): void {
    const existing = this.state.pets.get(pet.id);
    const s = this.toPetState(pet);
    if (existing) Object.assign(existing, s);
    else this.state.pets.set(pet.id, s);
  }

  syncMemoryObject(obj: MemoryObject): void {
    const existing = this.state.memoryObjects.get(obj.id);
    const s = this.toMemoryObjectState(obj);
    if (existing) Object.assign(existing, s);
    else this.state.memoryObjects.set(obj.id, s);
  }

  removeMemoryObjectFromState(id: string): void {
    this.state.memoryObjects.delete(id);
  }

  removeMemoryObjectsForMemory(memoryId: string): void {
    for (const [id, obj] of [...this.state.memoryObjects.entries()]) {
      if (obj.memoryId === memoryId) this.state.memoryObjects.delete(id);
    }
  }

  /** Public wrappers used by REST routes when the room is already alive. */
  petActionFromRest(userId: string, petId: string, action: string): void {
    this.handlePetAction(userId, { petId, action });
  }

  petCustomizeFromRest(userId: string, petId: string, patch: { name?: string; accessory?: string; color?: string }): void {
    this.handlePetCustomize(userId, { petId, ...patch });
  }

  memoryObjectUpdateFromRest(payload: any): void {
    this.handleMemoryObjectUpdate("rest", payload);
  }

  syncGiftPlacement(p: GiftPlacement): void {
    this.state.giftPlacements.set(p.id, this.toGiftPlacementState(p));
  }

  removeGiftPlacementFromState(id: string): void {
    this.state.giftPlacements.delete(id);
  }

  refreshGiftState(): void {
    // Re-read placements/equipment so REST edits are reflected immediately.
    for (const key of [...this.state.giftPlacements.keys()]) this.state.giftPlacements.delete(key);
    for (const gift of store.listGifts(this.coupleId)) {
      for (const p of gift.placements) this.state.giftPlacements.set(p.id, this.toGiftPlacementState(p));
    }
    for (const p of this.state.players.values()) {
      p.equipmentJson = JSON.stringify(store.getEquippedGiftsForUser(p.userId));
    }
    this.notifyRefresh("gifts");
  }

  broadcastSystemMessage(text: string): void {
    this.pushSystemChat(text);
  }

  // ── Movement, chat, emotes ──────────────────────────────────────────────────
  private handleMove(userId: string, msg: any): void {
    const player = this.state.players.get(userId);
    const track = this.moves.get(userId);
    if (!player || !track) return;
    const now = Date.now();
    const res = validateMove({ x: track.x, z: track.z, lastMoveAt: track.lastMoveAt }, msg, now);
    if (res.moved) {
      // Walking away cancels a held interaction (hug, sit, hold hands, etc.).
      if (player.interaction && player.interaction !== "wave") this.cancelInteraction(userId, false);
      if (player.followingId) {
        player.followingId = "";
        player.interaction = "";
        player.interactionWith = "";
      }
    }
    player.x = res.x;
    player.z = res.z;
    player.rotation = res.rotation;
    player.animation = res.animation;
    if (res.moved) {
      track.x = res.x;
      track.z = res.z;
      track.lastMoveAt = now;
    } else if (track.lastMoveAt < now - 5000) {
      // Keep idle players from accumulating "free" movement budget indefinitely.
      track.lastMoveAt = now;
    }
  }

  private handleChat(userId: string, msg: any): void {
    const player = this.state.players.get(userId);
    const track = this.moves.get(userId);
    if (!player || !track) return;
    const now = Date.now();
    if (now - track.lastChatAt < 350) return;
    const text = String(msg?.text ?? "").trim().slice(0, LIMITS.chatMessage.max);
    if (!text) return;
    track.lastChatAt = now;
    const chat: ChatMessage = { id: `c-${now}-${Math.random().toString(36).slice(2, 7)}`, userId, name: player.name, text, at: now, kind: "chat" };
    this.chatLog.push(chat);
    if (this.chatLog.length > 50) this.chatLog.shift();
    this.broadcast("chat", chat);
  }

  private handleEmote(userId: string, msg: any): void {
    const player = this.state.players.get(userId);
    const track = this.moves.get(userId);
    if (!player || !track) return;
    const emoji = String(msg?.emoji ?? "");
    if (!EMOJIS.includes(emoji)) return;
    const now = Date.now();
    if (now - track.lastEmoteAt < 250) return;
    track.lastEmoteAt = now;
    this.broadcast("emote", { userId, name: player.name, emoji, at: now });
  }

  // ── Couple interactions with consent ────────────────────────────────────────
  private handleInteractionRequest(userId: string, msg: any): void {
    const player = this.state.players.get(userId);
    if (!player) return;
    const type = String(msg?.type) as InteractionType;
    const targetId = String(msg?.targetUserId || "");
    const def = INTERACTIONS.find((i) => i.type === type);
    if (!def) throw new store.HttpError(400, "Interaksi tidak dikenal.");
    if (!targetId || targetId === userId) throw new store.HttpError(400, "Pilih pasanganmu dulu ya.");
    const target = this.state.players.get(targetId);
    const targetClient = this.clientsByUser.get(targetId);
    if (!target || !targetClient) throw new store.HttpError(404, "Pasanganmu sedang tidak online.");

    const now = Date.now();
    if (type === "wave") {
      this.cancelInteraction(userId, false);
      player.animation = "wave";
      player.interaction = "wave";
      player.interactionWith = targetId;
      const track = this.moves.get(userId);
      if (track) track.waveUntil = now + 2600;
      this.toast(targetClient, "info", `${player.name} melambaikan tangan padamu 👋`);
      this.toastUser(userId, "success", `Kamu melambai ke ${target.name} 👋`);
      return;
    }
    if (!CONSENT_INTERACTIONS.includes(type)) throw new store.HttpError(400, "Interaksi ini tidak memerlukan permintaan.");
    // One pending request per sender → target at a time.
    for (const [key, req] of this.pendingInteractions.entries()) {
      if (req.fromUserId === userId) this.pendingInteractions.delete(key);
    }
    const req: InteractionRequest = {
      id: `ir-${now}-${Math.random().toString(36).slice(2, 7)}`,
      fromUserId: userId,
      fromName: player.name,
      targetUserId: targetId,
      type,
      at: now,
    };
    this.pendingInteractions.set(targetId, req);
    targetClient.send("interaction:request", req);
    this.toastUser(userId, "info", `Menunggu izin ${target.name} untuk ${def.label.toLowerCase()}...`);
  }

  private handleInteractionResponse(userId: string, msg: any): void {
    const req = this.pendingInteractions.get(userId);
    if (!req || req.fromUserId !== String(msg?.fromUserId) || req.type !== String(msg?.type)) {
      throw new store.HttpError(404, "Permintaan interaksi sudah tidak berlaku.");
    }
    this.pendingInteractions.delete(userId);
    const def = INTERACTIONS.find((i) => i.type === req.type);
    const from = this.state.players.get(req.fromUserId);
    const target = this.state.players.get(userId);
    const accepted = Boolean(msg?.accept);
    if (!accepted) {
      this.toastUser(req.fromUserId, "info", `${target?.name || "Pasanganmu"} belum ingin ${def?.label.toLowerCase() || "itu"} sekarang.`);
      this.toastUser(userId, "info", "Permintaan ditolak dengan lembut. Tetap sayang ya 💗");
      return;
    }
    if (!from || !target) return;
    const now = Date.now();
    this.cancelInteraction(req.fromUserId, false);
    this.cancelInteraction(userId, false);

    if (req.type === "follow") {
      from.followingId = userId;
      from.interaction = "follow";
      from.interactionWith = userId;
      this.toastUser(userId, "success", `${from.name} sekarang mengikutimu 🐾`);
      this.toastUser(req.fromUserId, "success", `Kamu mengikuti ${target.name}. Tekan Berhenti untuk berhenti.`);
      return;
    }
    if (HELD_INTERACTIONS.includes(req.type)) {
      this.applyPairInteraction(from, target, req.type, now);
      this.announce("success", req.type === "hug" ? `${from.name} & ${target.name} berpelukan 🤗` : req.type === "kiss" ? `${from.name} & ${target.name} ciuman manis 😘` : req.type === "dance" ? `${from.name} & ${target.name} menari bersama 💃` : req.type === "sit" ? `${from.name} & ${target.name} duduk berdua 🪑` : `${from.name} & ${target.name} bergandengan tangan 🫶`);
    }
  }

  private applyPairInteraction(a: PlayerState, b: PlayerState, type: InteractionType, now: number): void {
    const sep = PAIR_SEPARATION[type] ?? 1.1;
    const midX = clamp((a.x + b.x) / 2, WORLD_BOUNDS.minX + 1, WORLD_BOUNDS.maxX - 1);
    const midZ = clamp((a.z + b.z) / 2, WORLD_BOUNDS.minZ + 1, WORLD_BOUNDS.maxZ - 1);
    let dx = b.x - a.x;
    let dz = b.z - a.z;
    const d = Math.hypot(dx, dz);
    if (d < 0.05) {
      dx = 1;
      dz = 0;
    } else {
      dx /= d;
      dz /= d;
    }
    a.x = midX - (dx * sep) / 2;
    a.z = midZ - (dz * sep) / 2;
    b.x = midX + (dx * sep) / 2;
    b.z = midZ + (dz * sep) / 2;
    const rotA = Math.atan2(dx, dz);
    a.rotation = normalizeAngle(rotA);
    b.rotation = normalizeAngle(rotA + Math.PI);
    const anim = PAIR_ANIMATION[type] ?? "idle";
    a.animation = anim;
    b.animation = anim;
    for (const [self, other] of [[a, b], [b, a]] as [PlayerState, PlayerState][]) {
      self.interaction = type;
      self.interactionWith = other.userId;
      self.followingId = "";
      const track = this.moves.get(self.userId);
      if (track) {
        track.x = self.x;
        track.z = self.z;
        track.lastMoveAt = now;
      }
      this.interactionAnchors.set(self.userId, { x: self.x, z: self.z });
    }
  }

  /** Clear a player's held interaction (and its partner's matching state). */
  private cancelInteraction(userId: string, notify: boolean): void {
    const p = this.state.players.get(userId);
    if (!p) return;
    let changed = false;

    // If the follower cancels, clear follow state.
    if (p.followingId) {
      p.followingId = "";
      if (p.interaction === "follow") {
        p.interaction = "";
        p.interactionWith = "";
      }
      changed = true;
    }
    // Stop anyone who is following this player too (lets the followed partner release them).
    for (const other of this.state.players.values()) {
      if (other.userId !== userId && other.followingId === userId) {
        other.followingId = "";
        if (other.interaction === "follow") {
          other.interaction = "";
          other.interactionWith = "";
        }
        changed = true;
      }
    }
    const others = [...this.state.players.values()].filter((o) => o.userId !== userId);
    if (p.interaction && p.interaction !== "follow") {
      if (p.interaction !== "wave" && HELD_INTERACTIONS.includes(p.interaction as InteractionType)) {
        const partner = others.find((o) => o.userId === p.interactionWith) || others.find((o) => o.interaction === p.interaction && o.interactionWith === userId);
        if (partner) {
          partner.interaction = "";
          partner.interactionWith = "";
          partner.animation = "idle";
          this.interactionAnchors.delete(partner.userId);
        }
      }
      p.interaction = "";
      p.interactionWith = "";
      if (p.animation !== "walk" && p.animation !== "run" && p.animation !== "idle") p.animation = "idle";
      changed = true;
    }
    this.interactionAnchors.delete(userId);
    if (notify && changed) this.toastUser(userId, "info", "Interaksi dihentikan.");
  }

  // ── Furniture ───────────────────────────────────────────────────────────────
  private handleFurnitureBuy(userId: string, msg: any, client: Client): void {
    const catalogId = String(msg?.catalogId || "");
    const cat = FURNITURE_BY_ID[catalogId];
    if (!cat) throw new store.HttpError(400, "Furnitur tidak ada di katalog.");
    const owned = store.listFurniture(this.coupleId).filter((f) => f.catalogId === catalogId).length;
    if (owned >= 12) throw new store.HttpError(400, "Batas 12 unit untuk furnitur ini sudah tercapai.");
    const coins = store.spendCoins(this.coupleId, cat.price);
    this.state.coins = coins;
    const item = store.insertFurniture({
      coupleId: this.coupleId, catalogId, name: cat.name, room: cat.roomHint, x: 0, y: 0, z: 3, rotation: 0, color: cat.defaultColor, placed: false, createdBy: userId,
    });
    this.state.furniture.set(item.id, this.toFurnitureState(item));
    this.toast(client, "success", `${cat.name} dibeli! Atur posisinya di mode Edit Rumah.`);
    client.send("furniture:bought", { id: item.id });
    this.announce("info", `${this.state.players.get(userId)?.name || "Pasanganmu"} membeli ${cat.name}.`);
  }

  private handleFurnitureUpdate(userId: string, msg: any): void {
    const item = store.getFurniture(String(msg?.id || ""));
    if (!item || item.coupleId !== this.coupleId) throw new store.HttpError(404, "Furnitur tidak ditemukan di rumah kalian.");
    const cat = FURNITURE_BY_ID[item.catalogId];
    const patch: Partial<Pick<FurnitureItem, "room" | "x" | "y" | "z" | "rotation" | "color" | "placed">> = {};
    if (msg.x !== undefined || msg.z !== undefined) {
      const c = clampToWorld(Number(msg.x ?? item.x), Number(msg.z ?? item.z));
      if (!Number.isFinite(c.x) || !Number.isFinite(c.z)) throw new store.HttpError(400, "Posisi furnitur tidak valid.");
      patch.x = c.x;
      patch.z = c.z;
    }
    if (msg.y !== undefined && Number.isFinite(Number(msg.y))) patch.y = clamp(Number(msg.y), 0, 3);
    if (msg.rotation !== undefined && Number.isFinite(Number(msg.rotation))) patch.rotation = normalizeAngle(Number(msg.rotation));
    if (msg.color !== undefined) {
      const color = String(msg.color);
      if (!/^#[0-9a-fA-F]{6}$/.test(color)) throw new store.HttpError(400, "Warna tidak valid.");
      if (cat && !cat.palette.some((c) => c.toLowerCase() === color.toLowerCase())) throw new store.HttpError(400, "Warna itu tidak tersedia untuk furnitur ini.");
      patch.color = color;
    }
    if (msg.placed !== undefined) patch.placed = Boolean(msg.placed);
    if (msg.room !== undefined) {
      const room = String(msg.room) as RoomZone;
      if (!ROOM_ZONES.includes(room)) throw new store.HttpError(400, "Ruangan tidak dikenal.");
      patch.room = room;
    }
    const updated = store.updateFurniture(item.id, patch);
    if (!updated) return;
    this.syncFurniture(updated);
  }

  private syncFurniture(item: FurnitureItem): void {
    const existing = this.state.furniture.get(item.id);
    const s = this.toFurnitureState(item);
    if (existing) Object.assign(existing, s);
    else this.state.furniture.set(item.id, s);
  }

  // ── Pets ────────────────────────────────────────────────────────────────────
  private handlePetAction(userId: string, msg: any): void {
    const pet = store.getPet(String(msg?.petId || ""));
    if (!pet || pet.coupleId !== this.coupleId) throw new store.HttpError(404, "Hewan peliharaan tidak ditemukan.");
    const action = String(msg?.action || "");
    const def = PET_ACTIONS.find((a) => a.action === action);
    if (!def) throw new store.HttpError(400, "Aksi pet tidak dikenal.");
    const player = this.state.players.get(userId);
    const now = new Date().toISOString();
    const next: Partial<Pet> = { lastInteractionAt: now };

    switch (action) {
      case "feed":
        this.state.coins = store.spendCoins(this.coupleId, def.cost);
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
        this.state.coins = store.spendCoins(this.coupleId, def.cost);
        next.cleanliness = pet.cleanliness + 26;
        break;
      case "walk":
        next.happiness = pet.happiness + 14;
        next.hunger = pet.hunger - 6;
        next.cleanliness = pet.cleanliness - 8;
        next.followingUserId = userId;
        break;
      case "follow":
        next.followingUserId = pet.followingUserId === userId ? null : userId;
        break;
    }
    const updated = store.updatePet(pet.id, next);
    if (!updated) return;
    this.syncPetFromDb(updated);
    if (action === "feed") this.toastUser(userId, "success", `${pet.name} makan dengan lahap! 🍖`);
    else if (action === "play") this.toastUser(userId, "success", `${pet.name} senang bermain denganmu! 🎾`);
    else if (action === "pet") this.toastUser(userId, "success", `${pet.name} mendengkur bahagia. 🤍`);
    else if (action === "bathe") this.toastUser(userId, "success", `${pet.name} sekarang bersih dan wangi! 🛁`);
    else if (action === "walk") this.toastUser(userId, "success", `${pet.name} siap jalan-jalan bersamamu! 🦮`);
    else if (action === "follow") this.toastUser(userId, "info", updated.followingUserId ? `${pet.name} akan mengikutimu. 🐾` : `${pet.name} berhenti mengikuti.`);
    this.notifyRefresh("pets");
    void player;
  }

  private handlePetCustomize(userId: string, msg: any): void {
    const pet = store.getPet(String(msg?.petId || ""));
    if (!pet || pet.coupleId !== this.coupleId) throw new store.HttpError(404, "Hewan peliharaan tidak ditemukan.");
    const patch: Partial<Pet> = {};
    if (msg.name !== undefined) {
      const name = String(msg.name).trim().slice(0, LIMITS.petName.max);
      if (name.length < 1) throw new store.HttpError(400, "Nama hewan tidak boleh kosong.");
      patch.name = name;
    }
    if (msg.accessory !== undefined) {
      if (!PET_ACCESSORIES.some((a) => a.value === msg.accessory)) throw new store.HttpError(400, "Aksesori tidak tersedia.");
      patch.accessory = msg.accessory as PetAccessory;
    }
    if (msg.color !== undefined) {
      if (!/^#[0-9a-fA-F]{6}$/.test(String(msg.color))) throw new store.HttpError(400, "Warna tidak valid.");
      patch.color = String(msg.color);
    }
    const updated = store.updatePet(pet.id, patch);
    if (!updated) return;
    this.syncPetFromDb(updated);
    this.toastUser(userId, "success", `${updated.name} berhasil diubah. ✨`);
    this.notifyRefresh("pets");
  }

  // ── Memory objects (position tweaks while playing) ──────────────────────────
  private handleMemoryObjectUpdate(userId: string, msg: any): void {
    const obj = store.getMemoryObject(String(msg?.id || ""));
    if (!obj || obj.coupleId !== this.coupleId) throw new store.HttpError(404, "Objek kenangan tidak ditemukan.");
    const patch: Partial<Pick<MemoryObject, "x" | "y" | "z" | "rotation" | "scale" | "label">> = {};
    if (msg.x !== undefined || msg.z !== undefined) {
      const c = clampToWorld(Number(msg.x ?? obj.x), Number(msg.z ?? obj.z));
      if (!Number.isFinite(c.x) || !Number.isFinite(c.z)) throw new store.HttpError(400, "Posisi tidak valid.");
      patch.x = c.x;
      patch.z = c.z;
      if (obj.zone === "garden" && (patch.z! < 6.2 || patch.z! > 18.5)) patch.z = clamp(patch.z!, 6.2, 18.5);
    }
    if (msg.rotation !== undefined && Number.isFinite(Number(msg.rotation))) patch.rotation = normalizeAngle(Number(msg.rotation));
    if (msg.scale !== undefined && Number.isFinite(Number(msg.scale))) patch.scale = clamp(Number(msg.scale), 0.6, 1.8);
    if (msg.label !== undefined) patch.label = String(msg.label).slice(0, 48);
    const updated = store.updateMemoryObject(obj.id, patch);
    if (updated) this.syncMemoryObject(updated);
  }

  // ── Fishing mini-game ───────────────────────────────────────────────────────
  private clearFishingTimers(): void {
    for (const t of this.fishingTimers) clearTimeout(t);
    this.fishingTimers = [];
  }

  private handleFishingJoin(userId: string): void {
    const player = this.state.players.get(userId);
    if (!player) return;
    if (this.minigame.active === "memory_match" && this.minigame.match?.phase === "playing") {
      throw new store.HttpError(409, "Selesaikan Memory Match dulu sebelum memancing.");
    }
    const now = Date.now();
    const fresh = !this.minigame.fishing || !["waiting", "bite"].includes(this.minigame.fishing.phase);
    if (fresh) {
      this.clearFishingTimers();
      this.minigame.fishing = createIdleFishing();
    }
    const res = joinFishing(this.minigame.fishing, { id: userId, name: player.name }, now);
    this.minigame.fishing = res.state;
    this.minigame.active = "fishing";
    this.syncMinigame();
    this.toastUser(userId, "info", res.notice);
    if (res.scheduleBite) {
      this.announce("info", "🎣 Memancing dimulai! Tunggu pelampung bergerak, lalu tarik tepat waktu.");
      const fstate = res.state;
      const round = fstate.round;
      const waitMs = Math.max(200, fstate.biteAt - now);
      this.fishingTimers.push(
        setTimeout(() => {
          if (this.disposed) return;
          if (this.minigame.fishing !== fstate || fstate.round !== round || fstate.phase !== "waiting") return;
          triggerBite(fstate, Date.now());
          this.syncMinigame();
          this.announce("success", "🐟 Ikan menggigit! Tarik pancingmu sekarang!");
          this.fishingTimers.push(
            setTimeout(() => {
              if (this.disposed) return;
              if (this.minigame.fishing !== fstate || fstate.round !== round) return;
              finishFishingRound(fstate, Date.now());
              this.syncMinigame();
              this.announce("info", fstate.message);
              this.fishingTimers.push(
                setTimeout(() => {
                  if (this.disposed) return;
                  if (this.minigame.fishing !== fstate || fstate.round !== round) return;
                  this.minigame.fishing = null;
                  if (this.minigame.active === "fishing") this.minigame.active = "none";
                  this.syncMinigame();
                }, 6000),
              );
            }, 2900),
          );
        }, waitMs),
      );
    }
  }

  private handleFishingReel(userId: string): void {
    const now = Date.now();
    const outcome = reelFishing(this.minigame.fishing, userId, now);
    if (!outcome.ok) {
      this.syncMinigame();
      this.toastUser(userId, "error", outcome.message);
      return;
    }
    if (outcome.caught) {
      this.state.coins = store.addCoins(this.coupleId, outcome.caught.reward);
      store.addInventory(this.coupleId, "fish", outcome.caught.fishKey, 1);
      this.toastUser(userId, "success", `${outcome.caught.fishEmoji} ${outcome.caught.fishName} (${outcome.caught.weight} kg) tertangkap! +${outcome.caught.reward} koin`);
      this.broadcast("toast", { kind: "info", message: `${this.state.players.get(userId)?.name || "Pasanganmu"} menangkap ${outcome.caught.fishEmoji} ${outcome.caught.fishName}!` });
      this.broadcast("inventory:changed", { itemType: "fish", itemKey: outcome.caught.fishKey });
    }
    this.syncMinigame();
  }

  // ── Memory Match mini-game ──────────────────────────────────────────────────
  private handleMatchStart(userId: string): void {
    if (this.minigame.fishing && ["waiting", "bite"].includes(this.minigame.fishing.phase)) {
      throw new store.HttpError(409, "Selesaikan memancing dulu sebelum bermain kartu.");
    }
    const players = [...this.state.players.values()].filter((p) => p.online).map((p) => ({ id: p.userId, name: p.name }));
    if (players.length === 0) throw new store.HttpError(400, "Tidak ada pemain.");
    this.minigame.match = createMatch(players, userId);
    this.minigame.active = "memory_match";
    this.syncMinigame();
    this.announce("info", "🃏 Memory Match dimulai! Temukan pasangan kartu sebanyak mungkin.");
  }

  private handleMatchFlip(userId: string, msg: any): void {
    const cardId = Number(msg?.cardId);
    if (!Number.isInteger(cardId)) throw new store.HttpError(400, "Kartu tidak valid.");
    const now = Date.now();
    const outcome = flipCard(this.minigame.match, userId, cardId, now);
    if (!outcome.ok) {
      this.toastUser(userId, "error", outcome.message);
      return;
    }
    this.minigame.match = outcome.state;
    this.syncMinigame();
    if (outcome.state.phase === "finished") {
      this.announce("success", outcome.state.message);
    }
  }

  private handleMatchEnd(userId: string): void {
    const m = this.minigame.match;
    if (!m) return;
    const verdict = m.phase === "finished" ? m.message : `${this.state.players.get(userId)?.name || "Pemain"} mengakhiri permainan kartu.`;
    this.minigame.match = null;
    if (this.minigame.active === "memory_match") this.minigame.active = "none";
    this.syncMinigame();
    this.announce("info", verdict);
  }

  private handleMatchParticipantLeft(userId: string): void {
    const m = this.minigame.match;
    if (!m || m.phase !== "playing" || !(userId in m.scores)) return;
    delete m.scores[userId];
    delete m.names[userId];
    if (m.flipped.length) {
      m.flipped = [];
      m.lockUntil = 0;
    }
    const remaining = Object.keys(m.scores);
    if (remaining.length === 0) {
      this.minigame.match = null;
      if (this.minigame.active === "memory_match") this.minigame.active = "none";
    } else {
      m.turn = remaining[0];
      m.phase = "finished";
      m.winner = remaining[0];
      m.message = `${m.names[remaining[0]] || "Pemain"} menang! Pasanganmu meninggalkan permainan.`;
    }
    this.syncMinigame();
  }

  // ── Garden mini-game ────────────────────────────────────────────────────────
  private handleGardenPlant(userId: string, msg: any): void {
    const plotId = Number(msg?.plotId);
    const flowerKey = String(msg?.flowerKey || "");
    const flower = FLOWER_CATALOG.find((f) => f.key === flowerKey);
    if (!flower || !Number.isInteger(plotId)) throw new store.HttpError(400, "Data tanam tidak valid.");
    const plot = this.minigame.garden.plots.find((p) => p.id === plotId);
    if (!plot) throw new store.HttpError(404, "Petak taman tidak ditemukan.");
    if (plot.stage !== "empty") throw new store.HttpError(400, "Petak ini masih ditanami.");
    const coins = store.spendCoins(this.coupleId, flower.seedPrice);
    this.state.coins = coins;
    const outcome = plantFlower(this.minigame.garden, plotId, flowerKey, userId, Date.now());
    if (!outcome.ok || !outcome.plot) {
      store.addCoins(this.coupleId, flower.seedPrice);
      this.state.coins = store.getCoupleById(this.coupleId)?.coins ?? coins + flower.seedPrice;
      throw new store.HttpError(400, outcome.message);
    }
    store.saveGardenPlot(this.coupleId, outcome.plot);
    this.syncMinigame();
    this.toastUser(userId, "success", outcome.message);
    this.announce("info", `${this.state.players.get(userId)?.name || "Pasanganmu"} menanam ${flower.emoji} ${flower.name} di taman.`);
  }

  private handleGardenWater(userId: string, msg: any): void {
    const plotId = Number(msg?.plotId);
    const outcome = waterPlot(this.minigame.garden, plotId, userId, Date.now());
    if (!outcome.ok || !outcome.plot) {
      this.toastUser(userId, "error", outcome.message);
      return;
    }
    store.saveGardenPlot(this.coupleId, outcome.plot);
    this.syncMinigame();
    this.toastUser(userId, "success", outcome.message);
    const partnerId = Object.keys(this.state.players).find((id) => id !== userId);
    if (partnerId) this.toastUser(partnerId, "info", `${this.state.players.get(userId)?.name || "Pasanganmu"} menyiram ${outcome.plot.flowerName || "tanaman"}.`);
  }

  private handleGardenHarvest(userId: string, msg: any): void {
    const plotId = Number(msg?.plotId);
    const outcome = harvestPlot(this.minigame.garden, plotId, Date.now());
    if (!outcome.ok || !outcome.plot) {
      this.toastUser(userId, "error", outcome.message);
      return;
    }
    this.state.coins = store.addCoins(this.coupleId, outcome.reward || 0);
    if (outcome.flowerKey) store.addInventory(this.coupleId, "flower", outcome.flowerKey, 1);
    store.saveGardenPlot(this.coupleId, outcome.plot);
    this.syncMinigame();
    this.toastUser(userId, "success", outcome.message);
    this.broadcast("inventory:changed", { itemType: "flower", itemKey: outcome.flowerKey });
    if (outcome.flowerKey) this.announce("info", `${this.state.players.get(userId)?.name || "Pasanganmu"} memanen ${outcome.plot.flowerEmoji || "bunga"} ${outcome.plot.flowerName || ""}.`);
  }

  // ── Heartbeat: minigame timers, pet simulation, garden growth, cleanup ───────
  private heartbeat(): void {
    if (this.disposed) return;
    const now = Date.now();
    this.tickCounter++;
    this.gardenCounter++;
    this.statsCounter++;

    // Dispose rooms that stay empty for ~10 minutes (autoDispose is off so short
    // disconnects can reconnect; this keeps long-idle rooms from leaking memory).
    if (this.clients.length === 0) {
      this.emptyTicks++;
      if (this.emptyTicks > 2400) {
        void this.disconnect();
        return;
      }
    } else {
      this.emptyTicks = 0;
    }

    // Resolve memory match lock after a mismatch.
    if (this.minigame.match) {
      if (resolveLock(this.minigame.match, now)) this.syncMinigame();
    }
    // Fishing fallback if a timer was throttled.
    if (this.minigame.fishing) {
      const f = this.minigame.fishing;
      if (f.phase === "bite" && now > f.deadline + 700) {
        finishFishingRound(f, now);
        this.syncMinigame();
        this.announce("info", f.message);
      }
    }
    // Expire pending interaction requests after 20 seconds.
    if (this.tickCounter % 4 === 0) {
      for (const [targetId, req] of [...this.pendingInteractions.entries()]) {
        if (now - req.at > 20000) {
          this.pendingInteractions.delete(targetId);
          this.toastUser(req.fromUserId, "info", "Permintaan interaksi kedaluwarsa.");
        }
      }
      // Reset waves.
      for (const p of this.state.players.values()) {
        const track = this.moves.get(p.userId);
        if (p.interaction === "wave" && track && track.waveUntil && now > track.waveUntil) {
          p.interaction = "";
          p.interactionWith = "";
          if (p.animation === "wave") p.animation = "idle";
          track.waveUntil = 0;
        }
      }
    }
    // Garden growth ticks once per second.
    if (this.gardenCounter >= 4) {
      this.gardenCounter = 0;
      const before = JSON.stringify(this.minigame.garden);
      if (tickGarden(this.minigame.garden, now)) {
        if (before !== JSON.stringify(this.minigame.garden)) {
          for (const plot of this.minigame.garden.plots) store.saveGardenPlot(this.coupleId, plot);
          this.syncMinigame();
        }
      }
    }
    // Players who accepted a "follow" request trail their partner automatically.
    this.simulateFollowers(0.25);
    // Pet simulation: movement every tick (250ms), slow stat decay while playing (1 point per 2 minutes).
    this.simulatePets(now, this.statsCounter >= PET_DECAY_TICKS);
    if (this.statsCounter >= PET_DECAY_TICKS) this.statsCounter = 0;
  }

  private simulateFollowers(dt: number): void {
    for (const p of this.state.players.values()) {
      if (!p.followingId) continue;
      const target = this.state.players.get(p.followingId);
      if (!target || !target.online) {
        p.followingId = "";
        if (p.interaction === "follow") {
          p.interaction = "";
          p.interactionWith = "";
        }
        p.animation = "idle";
        continue;
      }
      const dx = target.x - p.x;
      const dz = target.z - p.z;
      const dist = Math.hypot(dx, dz);
      if (dist > 1.35) {
        const step = Math.min(dist - 1.15, 3.0 * dt);
        p.x = clamp(p.x + (dx / dist) * step, WORLD_BOUNDS.minX, WORLD_BOUNDS.maxX);
        p.z = clamp(p.z + (dz / dist) * step, WORLD_BOUNDS.minZ, WORLD_BOUNDS.maxZ);
        p.rotation = normalizeAngle(Math.atan2(dx, dz));
        p.animation = dist - step > 1.6 ? "walk" : "idle";
        const track = this.moves.get(p.userId);
        if (track) {
          track.x = p.x;
          track.z = p.z;
          track.lastMoveAt = Date.now();
        }
      } else if (p.animation === "walk") {
        p.animation = "idle";
      }
    }
  }

  private simulatePets(now: number, decay: boolean): void {
    if (this.state.pets.size === 0) return;
    const dt = 0.25;
    for (const pet of this.state.pets.values()) {
      let targetX: number | null = null;
      let targetZ: number | null = null;
      let speed = 1.35;
      const follow = pet.followingUserId ? this.state.players.get(pet.followingUserId) : null;
      if (follow && follow.online) {
        targetX = follow.x + 1.05;
        targetZ = follow.z + 0.65;
        speed = 2.1;
        if (Math.hypot(targetX - pet.x, targetZ - pet.z) < 1.15) {
          targetX = null;
          targetZ = null;
        }
      } else if (pet.followingUserId && !follow) {
        pet.followingUserId = "";
      }
      if (targetX === null || targetZ === null) {
        // Gentle wandering around the pet's cozy home spot.
        const homeX = pet.species === "cat" ? 2.1 : pet.species === "dog" ? -1.4 : 6.2;
        const homeZ = pet.species === "rabbit" ? 9.2 : 2.2;
        if (Math.random() < 0.12) {
          pet.x = clamp(pet.x + (Math.random() - 0.5) * 0.5, homeX - 2.2, homeX + 2.2);
          pet.z = clamp(pet.z + (Math.random() - 0.5) * 0.5, homeZ - 2.0, homeZ + 2.0);
        }
        if (pet.x < homeX - 2.4) pet.x += 0.06;
        if (pet.x > homeX + 2.4) pet.x -= 0.06;
        if (pet.z < homeZ - 2.2) pet.z += 0.06;
        if (pet.z > homeZ + 2.2) pet.z -= 0.06;
      } else {
        const dx = targetX - pet.x;
        const dz = targetZ - pet.z;
        const dist = Math.hypot(dx, dz);
        if (dist > 0.05) {
          const step = Math.min(dist, speed * dt);
          pet.x += (dx / dist) * step;
          pet.z += (dz / dist) * step;
        }
      }
      pet.room = zoneAt(pet.x, pet.z);
      if (decay) {
        pet.hunger = Math.max(0, pet.hunger - 1);
        pet.happiness = Math.max(0, pet.happiness - 1);
        pet.cleanliness = Math.max(0, pet.cleanliness - 1);
        store.updatePet(pet.id, { hunger: pet.hunger, happiness: pet.happiness, cleanliness: pet.cleanliness, x: pet.x, z: pet.z, room: pet.room as RoomZone, followingUserId: pet.followingUserId || null });
      }
    }
    void now;
  }
}
