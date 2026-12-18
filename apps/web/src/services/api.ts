import type {
  AuthResponse,
  BootstrapResponse,
  Character,
  CharacterLook,
  Couple,
  Gift,
  GiftAsset,
  GiftCatalogItem,
  GiftCustomization,
  GiftHistoryEntry,
  GiftPlacement,
  Memory,
  MemoryAsset,
  MemoryCategory,
  MemoryComment,
  MemoryObject,
  MemoryObjectType,
  MemoryReaction,
  Pet,
  PetAccessory,
  PetSpecies,
  Profile,
  RoomZone,
  WorldConfig,
} from "@little-us/types";

const API_BASE = ((import.meta.env.VITE_API_URL as string | undefined) || "").replace(/\/$/, "");

export function apiUrl(path: string): string {
  if (/^https?:\/\//i.test(path)) return path;
  return `${API_BASE}${path.startsWith("/") ? path : `/${path}`}`;
}

/** Absolute (or same-origin) URL for a signed media path returned by the API. */
export function mediaUrl(path: string | null | undefined): string {
  if (!path) return "";
  return apiUrl(path);
}

export function wsUrl(): string {
  const fromEnv = (import.meta.env.VITE_WS_URL as string | undefined) || (import.meta.env.VITE_API_URL as string | undefined);
  if (fromEnv) {
    const u = fromEnv.replace(/\/$/, "");
    if (u.startsWith("http")) return u.replace(/^http/i, "ws");
    if (u.startsWith("ws")) return u;
  }
  const proto = window.location.protocol === "https:" ? "wss:" : "ws:";
  // In dev the Vite server (5173 or LAN) proxies REST, but websockets connect straight to the game server.
  if (import.meta.env.DEV) return `${proto}//${window.location.hostname}:2567`;
  return `${proto}//${window.location.host}`;
}

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

let tokenGetter: () => string | null = () => null;
export function setTokenGetter(fn: () => string | null): void {
  tokenGetter = fn;
}
let unauthorizedHandler: (() => void) | null = null;
export function setUnauthorizedHandler(fn: () => void): void {
  unauthorizedHandler = fn;
}

async function request<T>(method: string, path: string, body?: unknown, isForm = false): Promise<T> {
  const headers: Record<string, string> = {};
  const token = tokenGetter();
  if (token) headers.Authorization = `Bearer ${token}`;
  let payload: BodyInit | undefined;
  if (body instanceof FormData) {
    payload = body;
  } else if (body !== undefined) {
    headers["Content-Type"] = "application/json";
    payload = JSON.stringify(body);
  }
  let res: Response;
  try {
    res = await fetch(apiUrl(path), { method, headers, body: payload });
  } catch {
    throw new ApiError(0, "Tidak dapat terhubung ke server. Pastikan server Little Us berjalan.");
  }
  const text = await res.text();
  let data: any = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = text;
    }
  }
  if (!res.ok) {
    const message = (data && typeof data === "object" && data.error) || `Permintaan gagal (${res.status}).`;
    if (res.status === 401 && token && unauthorizedHandler) unauthorizedHandler();
    throw new ApiError(res.status, String(message));
  }
  void isForm;
  return data as T;
}

const get = <T>(path: string) => request<T>("GET", path);
const post = <T>(path: string, body?: unknown) => request<T>("POST", path, body ?? {});
const patch = <T>(path: string, body: unknown) => request<T>("PATCH", path, body);
const put = <T>(path: string, body: unknown) => request<T>("PUT", path, body);
const del = <T>(path: string) => request<T>("DELETE", path);

export interface CatalogResponse {
  catalog: GiftCatalogItem[];
}
export interface GiftsResponse {
  gifts: Gift[];
  history: GiftHistoryEntry[];
}

export const api = {
  // ── Auth ──
  register: (input: { email: string; password: string; displayName: string }) => post<AuthResponse>("/api/auth/register", input),
  login: (input: { email: string; password: string }) => post<AuthResponse>("/api/auth/login", input),
  me: () => get<BootstrapResponse>("/api/auth/me"),
  updateProfile: (input: { displayName?: string; avatarColor?: string }) => patch<BootstrapResponse>("/api/auth/profile", input),

  // ── Couple ──
  createCouple: (input: { name?: string; anniversaryDate?: string | null; togetherSince?: string | null }) =>
    post<{ couple: Couple; bootstrap: BootstrapResponse }>("/api/couple/create", input),
  joinCouple: (inviteCode: string) => post<{ couple: Couple; bootstrap: BootstrapResponse }>("/api/couple/join", { inviteCode }),
  updateCouple: (input: { name?: string; anniversaryDate?: string | null; togetherSince?: string | null }) =>
    patch<{ couple: Couple; bootstrap: BootstrapResponse }>("/api/couple", input),
  regenerateInvite: () => post<{ couple: Couple }>("/api/couple/invite/regenerate"),

  // ── Character & world ──
  updateCharacter: (input: Partial<CharacterLook>) => put<{ character: Character; bootstrap: BootstrapResponse }>("/api/character", input),
  updateWorld: (input: Partial<Pick<WorldConfig, "name" | "theme" | "weather" | "gardenStyle" | "floorColor" | "wallColor">>) =>
    patch<{ world: WorldConfig; bootstrap: BootstrapResponse }>("/api/world", input),

  // ── Pets ──
  adoptPet: (input: { species: PetSpecies; name: string; color: string; accessory: PetAccessory }) =>
    post<{ pet: Pet; bootstrap: BootstrapResponse }>("/api/pets/adopt", input),
  updatePet: (id: string, input: { name?: string; color?: string; accessory?: PetAccessory }) =>
    patch<{ pet: Pet; bootstrap: BootstrapResponse }>(`/api/pets/${id}`, input),
  petAction: (id: string, action: string) => post<{ pet: Pet; bootstrap: BootstrapResponse }>(`/api/pets/${id}/action`, { action }),

  // ── Memories ──
  listMemories: () => get<{ memories: Memory[] }>("/api/memories"),
  createMemory: (input: {
    title: string;
    description?: string;
    personalMessage?: string;
    eventDate: string;
    location?: string;
    category: MemoryCategory;
    mood?: string;
  }) => post<{ memory: Memory; bootstrap: BootstrapResponse }>("/api/memories", input),
  updateMemory: (id: string, input: Partial<{ title: string; description: string; personalMessage: string; eventDate: string; location: string; category: MemoryCategory; mood: string }>) =>
    patch<{ memory: Memory; bootstrap: BootstrapResponse }>(`/api/memories/${id}`, input),
  deleteMemory: (id: string) => del<{ removed: string; bootstrap: BootstrapResponse }>(`/api/memories/${id}`),
  uploadMemoryAsset: (id: string, file: File, durationSeconds?: number | null) => {
    const fd = new FormData();
    fd.append("file", file);
    if (durationSeconds != null && Number.isFinite(durationSeconds)) fd.append("durationSeconds", String(durationSeconds));
    return request<{ asset: MemoryAsset; memory: Memory; bootstrap: BootstrapResponse }>("POST", `/api/memories/${id}/assets`, fd, true);
  },
  deleteMemoryAsset: (memoryId: string, assetId: string) => del<{ memory: Memory; bootstrap: BootstrapResponse }>(`/api/memories/${memoryId}/assets/${assetId}`),
  addMemoryComment: (memoryId: string, body: string) => post<{ comment: MemoryComment; memory: Memory }>(`/api/memories/${memoryId}/comments`, { body }),
  toggleMemoryReaction: (memoryId: string, emoji: string) => post<{ reactions: MemoryReaction[]; memory: Memory }>(`/api/memories/${memoryId}/reactions`, { emoji }),
  addMemoryObject: (input: { memoryId: string; objectType: MemoryObjectType; x: number; z: number; rotation?: number; scale?: number; label?: string }) =>
    post<{ object: MemoryObject; bootstrap: BootstrapResponse }>("/api/memories/objects", input),
  updateMemoryObject: (objectId: string, input: Partial<{ x: number; z: number; rotation: number; scale: number; label: string }>) =>
    patch<{ object: MemoryObject; bootstrap: BootstrapResponse }>(`/api/memories/objects/${objectId}`, input),
  deleteMemoryObject: (objectId: string) => del<{ removed: string; bootstrap: BootstrapResponse }>(`/api/memories/objects/${objectId}`),

  // ── Gifts ──
  giftCatalog: () => get<CatalogResponse>("/api/gifts/catalog"),
  listGifts: () => get<GiftsResponse>("/api/gifts"),
  createGift: (input: {
    catalogId: string;
    name: string;
    givenDate: string;
    giverId: string;
    receiverId: string;
    message: string;
    story: string;
    customization: Omit<GiftCustomization, "giftId">;
  }) => post<{ gift: Gift; bootstrap: BootstrapResponse }>("/api/gifts", input),
  updateGift: (id: string, input: Partial<{ name: string; givenDate: string; giverId: string; receiverId: string; message: string; story: string }>) =>
    patch<{ gift: Gift; bootstrap: BootstrapResponse }>(`/api/gifts/${id}`, input),
  deleteGift: (id: string) => del<{ removed: string; bootstrap: BootstrapResponse }>(`/api/gifts/${id}`),
  customizeGift: (id: string, input: Partial<Omit<GiftCustomization, "giftId">>) =>
    post<{ gift: Gift; bootstrap: BootstrapResponse }>(`/api/gifts/${id}/customize`, input),
  uploadGiftAsset: (id: string, file: File) => {
    const fd = new FormData();
    fd.append("file", file);
    return request<{ asset: GiftAsset; gift: Gift; bootstrap: BootstrapResponse }>("POST", `/api/gifts/${id}/assets`, fd, true);
  },
  deleteGiftAsset: (giftId: string, assetId: string) => del<{ gift: Gift; bootstrap: BootstrapResponse }>(`/api/gifts/${giftId}/assets/${assetId}`),
  placeGift: (id: string, input: { room?: RoomZone; x: number; z: number; rotation?: number }) =>
    post<{ placement: GiftPlacement; gift: Gift; bootstrap: BootstrapResponse }>(`/api/gifts/${id}/place`, input),
  removeGiftPlacement: (giftId: string, placementId: string) =>
    del<{ removed: string; gift: Gift; bootstrap: BootstrapResponse }>(`/api/gifts/${giftId}/placements/${placementId}`),
  equipGift: (id: string) => post<{ gift: Gift; bootstrap: BootstrapResponse }>(`/api/gifts/${id}/equip`),
  unequipGift: (id: string) => post<{ gift: Gift; bootstrap: BootstrapResponse }>(`/api/gifts/${id}/unequip`),
};

export function errorMessage(err: unknown): string {
  if (err instanceof Error) return err.message;
  return "Terjadi kesalahan. Coba lagi ya.";
}

export type { Profile };
