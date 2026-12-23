import { Client, type Room } from "colyseus.js";
import { create } from "zustand";
import type {
  CharacterAnimation,
  ChatMessage,
  FurnitureSnapshot,
  GiftPlacement,
  InteractionRequest,
  MemoryObject,
  MinigameRoomState,
  Pet,
  WorldConfig,
} from "@little-us/types";
import { createEmptyGarden, emptyMinigameState, safeJsonParse } from "@little-us/shared";
import { wsUrl } from "../services/api";
import { toast } from "./toastStore";

export interface PlayerSnap {
  userId: string;
  coupleId: string;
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

export interface ClientWorldSnapshot {
  players: Record<string, PlayerSnap>;
  furniture: Record<string, FurnitureSnapshot>;
  pets: Record<string, Pet>;
  memoryObjects: Record<string, MemoryObject>;
  giftPlacements: Record<string, GiftPlacement>;
  coins: number;
  world: WorldConfig | null;
  minigame: MinigameRoomState;
  tick: number;
}

export const EMPTY_SNAPSHOT: ClientWorldSnapshot = {
  players: {},
  furniture: {},
  pets: {},
  memoryObjects: {},
  giftPlacements: {},
  coins: 0,
  world: null,
  minigame: emptyMinigameState(),
  tick: 0,
};

export type ConnectionStatus = "idle" | "connecting" | "connected" | "reconnecting" | "error";

interface WorldStoreState {
  status: ConnectionStatus;
  error: string | null;
  coupleId: string | null;
  snapshot: ClientWorldSnapshot;
  version: number;
  chat: ChatMessage[];
  onlineUserIds: string[];
  interactionRequest: InteractionRequest | null;
  lastEmote: { userId: string; name: string; emoji: string; at: number } | null;
  lastBought: { id: string; at: number } | null;
  connect: (coupleId: string, token: string) => Promise<void>;
  disconnect: () => void;
  send: (type: string, payload?: unknown) => boolean;
  respondInteraction: (accept: boolean) => void;
  clearInteractionRequest: () => void;
}

// ── Module-level realtime handles (not React state) ──────────────────────────
let roomRef: Room | null = null;
let clientRef: Client | null = null;
let currentToken: string | null = null;
let manualClose = false;
let reconnectLoop = false;
/** In-flight connect() attempt, shared by duplicate callers (e.g. React StrictMode's double effect). */
let connectAttempt: { coupleId: string; token: string; promise: Promise<void> } | null = null;
let refreshTimer: number | null = null;
let refreshHandler: (() => void) | null = null;

export function registerRefreshHandler(fn: () => void): void {
  refreshHandler = fn;
}

function scheduleRefresh(): void {
  if (refreshTimer !== null) return;
  refreshTimer = window.setTimeout(() => {
    refreshTimer = null;
    refreshHandler?.();
  }, 180);
}

const reconKey = (coupleId: string) => `littleus_recon_${coupleId}`;

function clearReconKeys(): void {
  for (const key of Object.keys(localStorage)) {
    if (key.startsWith("littleus_recon_")) localStorage.removeItem(key);
  }
}

function readMap<T>(map: any): Record<string, T> {
  const out: Record<string, T> = {};
  if (!map || typeof map.forEach !== "function") return out;
  map.forEach((value: any, key: any) => {
    out[String(key)] = value;
  });
  return out;
}

function parseSnapshot(state: any): ClientWorldSnapshot {
  const players: Record<string, PlayerSnap> = {};
  for (const [id, p] of Object.entries<PlayerSnap>(readMap<any>(state.players))) {
    players[id] = {
      userId: p.userId,
      coupleId: p.coupleId,
      name: p.name,
      x: Number(p.x) || 0,
      y: Number(p.y) || 0,
      z: Number(p.z) || 0,
      rotation: Number(p.rotation) || 0,
      animation: (p.animation || "idle") as CharacterAnimation,
      online: Boolean(p.online),
      followingId: p.followingId || "",
      interaction: p.interaction || "",
      interactionWith: p.interactionWith || "",
      lookJson: p.lookJson || "{}",
      equipmentJson: p.equipmentJson || "[]",
    };
  }
  const furniture: Record<string, FurnitureSnapshot> = {};
  for (const [id, f] of Object.entries<any>(readMap<any>(state.furniture))) {
    furniture[id] = {
      id,
      catalogId: f.catalogId,
      name: f.name,
      room: f.room,
      x: Number(f.x) || 0,
      y: Number(f.y) || 0,
      z: Number(f.z) || 0,
      rotation: Number(f.rotation) || 0,
      color: f.color,
      placed: Boolean(f.placed),
      updatedAt: f.updatedAt,
    };
  }
  const pets: Record<string, Pet> = {};
  for (const [id, p] of Object.entries<any>(readMap<any>(state.pets))) {
    pets[id] = {
      id,
      coupleId: p.coupleId || "",
      species: p.species,
      name: p.name,
      color: p.color,
      accessory: p.accessory,
      hunger: Number(p.hunger) || 0,
      happiness: Number(p.happiness) || 0,
      cleanliness: Number(p.cleanliness) || 0,
      room: p.room,
      x: Number(p.x) || 0,
      z: Number(p.z) || 0,
      followingUserId: p.followingUserId || null,
      lastInteractionAt: p.lastInteractionAt || null,
      createdBy: p.createdBy || "",
      createdAt: p.createdAt || "",
      updatedAt: p.updatedAt || "",
    };
  }
  const memoryObjects: Record<string, MemoryObject> = {};
  for (const [id, o] of Object.entries<any>(readMap<any>(state.memoryObjects))) {
    memoryObjects[id] = {
      id,
      coupleId: o.coupleId,
      memoryId: o.memoryId,
      objectType: o.objectType,
      zone: o.zone,
      x: Number(o.x) || 0,
      y: Number(o.y) || 0,
      z: Number(o.z) || 0,
      rotation: Number(o.rotation) || 0,
      scale: Number(o.scale) || 1,
      label: o.label || "",
      createdAt: o.createdAt || "",
    };
  }
  const giftPlacements: Record<string, GiftPlacement> = {};
  for (const [id, g] of Object.entries<any>(readMap<any>(state.giftPlacements))) {
    giftPlacements[id] = {
      id,
      giftId: g.giftId,
      coupleId: g.coupleId,
      room: g.room,
      x: Number(g.x) || 0,
      y: Number(g.y) || 0,
      z: Number(g.z) || 0,
      rotation: Number(g.rotation) || 0,
      createdAt: g.createdAt || "",
    };
  }
  const parsedMg = safeJsonParse<MinigameRoomState | null>(state.minigameJson, null);
  const baseMg = emptyMinigameState();
  const minigame: MinigameRoomState = parsedMg
    ? {
        active: parsedMg.active || "none",
        fishing: parsedMg.fishing ?? null,
        match: parsedMg.match ?? null,
        garden: parsedMg.garden && Array.isArray(parsedMg.garden.plots) && parsedMg.garden.plots.length > 0 ? parsedMg.garden : createEmptyGarden(),
      }
    : baseMg;
  let world: WorldConfig | null = null;
  try {
    const w = safeJsonParse<WorldConfig | null>(state.worldJson, null);
    if (w && (w as any).id) world = w;
  } catch {
    world = null;
  }
  return {
    players,
    furniture,
    pets,
    memoryObjects,
    giftPlacements,
    coins: Number(state.coins) || 0,
    world,
    minigame,
    tick: Number(state.tick) || 0,
  };
}

function attachRoom(room: Room, coupleId: string, token: string): void {
  roomRef = room;
  currentToken = token;
  manualClose = false;
  reconnectLoop = false;
  try {
    if (room.reconnectionToken) localStorage.setItem(reconKey(coupleId), room.reconnectionToken);
  } catch {
    /* storage may be unavailable */
  }
  const store = useWorldStore;
  store.setState({ status: "connected", error: null });

  // Initial state (if already synced by the time we attach).
  try {
    if (room.state && (room.state as any).players) {
      store.setState((s) => ({ snapshot: parseSnapshot(room.state), version: s.version + 1 }));
    }
  } catch {
    /* ignore */
  }

  room.onStateChange((state: any) => {
    if (roomRef !== room) return;
    store.setState((s) => ({ snapshot: parseSnapshot(state), version: s.version + 1 }));
  });

  room.onMessage("welcome", (msg: any) => {
    if (roomRef !== room) return;
    store.setState({ chat: Array.isArray(msg?.chat) ? msg.chat.slice(-60) : [] });
  });
  room.onMessage("chat", (msg: ChatMessage) => {
    if (roomRef !== room || !msg) return;
    store.setState((s) => {
      if (s.chat.some((c) => c.id === msg.id)) return s;
      return { chat: [...s.chat.slice(-69), msg] };
    });
  });
  room.onMessage("presence", (msg: any) => {
    if (roomRef !== room) return;
    store.setState({ onlineUserIds: Array.isArray(msg?.onlineUserIds) ? msg.onlineUserIds : [] });
  });
  room.onMessage("toast", (msg: any) => {
    if (roomRef !== room) return;
    const kind = msg?.kind === "success" || msg?.kind === "error" ? msg.kind : "info";
    if (kind === "success") toast.success(String(msg?.message || ""));
    else if (kind === "error") toast.error(String(msg?.message || ""));
    else toast.info(String(msg?.message || ""));
  });
  room.onMessage("refresh", () => {
    if (roomRef !== room) return;
    scheduleRefresh();
  });
  room.onMessage("inventory:changed", () => {
    if (roomRef !== room) return;
    scheduleRefresh();
  });
  room.onMessage("interaction:request", (req: InteractionRequest) => {
    if (roomRef !== room) return;
    store.setState({ interactionRequest: req });
  });
  room.onMessage("emote", (msg: any) => {
    if (roomRef !== room) return;
    store.setState({ lastEmote: { userId: String(msg.userId), name: String(msg.name || ""), emoji: String(msg.emoji), at: Number(msg.at) || Date.now() } });
  });
  room.onMessage("furniture:bought", (msg: any) => {
    if (roomRef !== room) return;
    store.setState({ lastBought: { id: String(msg?.id), at: Date.now() } });
  });
  room.onMessage("pong", () => undefined);

  room.onError((code, message) => {
    if (roomRef !== room) return;
    console.warn("[realtime] room error", code, message);
  });

  room.onLeave((code) => {
    if (roomRef !== room) return;
    roomRef = null;
    if (manualClose) {
      store.setState({ status: "idle" });
      return;
    }
    if (code === 4002) {
      // Seat taken over by another tab/device.
      store.setState({ status: "error", error: "Kamu membuka Little Us di perangkat lain. Sesi ini dihentikan." });
      toast.info("Kamu membuka Little Us di perangkat lain.");
      return;
    }
    void attemptReconnect();
  });
}

async function attemptReconnect(): Promise<void> {
  if (reconnectLoop || manualClose || !currentToken) return;
  reconnectLoop = true;
  const coupleId = useWorldStore.getState().coupleId;
  if (!coupleId) {
    reconnectLoop = false;
    return;
  }
  const token = currentToken;
  useWorldStore.setState({ status: "reconnecting" });
  for (let attempt = 0; attempt < 8; attempt++) {
    if (manualClose) break;
    await new Promise((r) => window.setTimeout(r, attempt === 0 ? 400 : 1500));
    if (manualClose) break;
    try {
      const client = new Client(wsUrl());
      clientRef = client;
      let room: Room | null = null;
      const saved = localStorage.getItem(reconKey(coupleId));
      if (saved && attempt < 4) {
        try {
          room = await client.reconnect(saved);
        } catch {
          localStorage.removeItem(reconKey(coupleId));
          room = null;
        }
      }
      if (!room) room = await client.joinOrCreate("world", { token, coupleId });
      attachRoom(room, coupleId, token);
      toast.success("Tersambung kembali ke dunia kalian ✨");
      reconnectLoop = false;
      return;
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (/bukan anggota|tidak valid|Token|403|401/i.test(msg) && attempt >= 2) break;
    }
  }
  reconnectLoop = false;
  if (!manualClose) {
    useWorldStore.setState({ status: "error", error: "Koneksi ke dunia terputus. Coba muat ulang halaman atau periksa server." });
  }
}

function detachRoom(): void {
  manualClose = true;
  if (refreshTimer !== null) {
    window.clearTimeout(refreshTimer);
    refreshTimer = null;
  }
  const room = roomRef;
  roomRef = null;
  if (room) {
    try {
      void room.leave(true);
    } catch {
      /* ignore */
    }
  }
  clientRef = null;
}

export const useWorldStore = create<WorldStoreState>((set, get) => ({
  status: "idle",
  error: null,
  coupleId: null,
  snapshot: EMPTY_SNAPSHOT,
  version: 0,
  chat: [],
  onlineUserIds: [],
  interactionRequest: null,
  lastEmote: null,
  lastBought: null,

  connect: async (coupleId, token) => {
    // React StrictMode runs mount effects twice, so connect() can be called again while the first
    // join is still in flight. Share that attempt instead of opening a second socket: the extra
    // socket would either steal our own seat or, once the room is full, land in a brand-new room
    // where our partner is missing.
    if (connectAttempt && connectAttempt.coupleId === coupleId && connectAttempt.token === token) {
      return connectAttempt.promise;
    }
    const cur = get();
    if (cur.coupleId === coupleId && (cur.status === "connected" || cur.status === "connecting" || cur.status === "reconnecting") && roomRef) return;
    if (roomRef) detachRoom();
    connectAttempt = null;
    manualClose = false;
    reconnectLoop = false;
    set({
      status: "connecting",
      error: null,
      coupleId,
      chat: [],
      onlineUserIds: [],
      interactionRequest: null,
      lastEmote: null,
      lastBought: null,
      snapshot: EMPTY_SNAPSHOT,
      version: cur.version + 1,
    });
    const promise = (async () => {
      try {
        const client = new Client(wsUrl());
        clientRef = client;
        let room: Room | null = null;
        const saved = localStorage.getItem(reconKey(coupleId));
        if (saved) {
          try {
            room = await client.reconnect(saved);
          } catch {
            localStorage.removeItem(reconKey(coupleId));
            room = null;
          }
        }
        if (!room) room = await client.joinOrCreate("world", { token, coupleId });
        if (manualClose) {
          void room.leave(true);
          return;
        }
        attachRoom(room, coupleId, token);
      } catch (err) {
        if (manualClose) return;
        const msg = err instanceof Error ? err.message : "Gagal terhubung ke dunia.";
        set({ status: "error", error: msg });
      }
    })();
    const attempt = { coupleId, token, promise };
    connectAttempt = attempt;
    try {
      await promise;
    } finally {
      if (connectAttempt === attempt) connectAttempt = null;
    }
  },

  disconnect: () => {
    connectAttempt = null;
    detachRoom();
    reconnectLoop = false;
    clearReconKeys();
    set({
      status: "idle",
      error: null,
      coupleId: null,
      snapshot: EMPTY_SNAPSHOT,
      version: get().version + 1,
      chat: [],
      onlineUserIds: [],
      interactionRequest: null,
      lastEmote: null,
      lastBought: null,
    });
  },

  send: (type, payload) => {
    if (!roomRef || get().status !== "connected") return false;
    try {
      roomRef.send(type, payload ?? {});
      return true;
    } catch {
      return false;
    }
  },

  respondInteraction: (accept) => {
    const req = get().interactionRequest;
    if (!req) return;
    if (roomRef) {
      try {
        roomRef.send("interaction:respond", { fromUserId: req.fromUserId, type: req.type, accept });
      } catch {
        /* ignore */
      }
    }
    set({ interactionRequest: null });
  },

  clearInteractionRequest: () => set({ interactionRequest: null }),
}));
