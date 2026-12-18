import { create } from "zustand";
import type { AuthResponse, BootstrapResponse } from "@little-us/types";
import { api, setTokenGetter, setUnauthorizedHandler } from "../services/api";
import { registerRefreshHandler, useWorldStore } from "./worldStore";

const TOKEN_KEY = "littleus_token";

export type AuthStatus = "loading" | "ready" | "guest";

interface AuthState {
  token: string | null;
  bootstrap: BootstrapResponse | null;
  status: AuthStatus;
  init: () => Promise<void>;
  applyAuth: (res: AuthResponse) => void;
  login: (email: string, password: string) => Promise<void>;
  register: (input: { email: string; password: string; displayName: string }) => Promise<void>;
  logout: () => void;
  refresh: () => Promise<void>;
  setBootstrap: (bootstrap: BootstrapResponse) => void;
}

export const useAuthStore = create<AuthState>((set, get) => ({
  token: null,
  bootstrap: null,
  status: "loading",

  init: async () => {
    const token = localStorage.getItem(TOKEN_KEY);
    if (!token) {
      set({ token: null, bootstrap: null, status: "guest" });
      return;
    }
    try {
      const bootstrap = await api.me();
      set({ token, bootstrap, status: "ready" });
    } catch {
      localStorage.removeItem(TOKEN_KEY);
      set({ token: null, bootstrap: null, status: "guest" });
    }
  },

  applyAuth: (res) => {
    localStorage.setItem(TOKEN_KEY, res.token);
    set({ token: res.token, bootstrap: res.bootstrap, status: "ready" });
  },

  login: async (email, password) => {
    const res = await api.login({ email: email.trim(), password });
    get().applyAuth(res);
  },

  register: async (input) => {
    const res = await api.register({ email: input.email.trim(), password: input.password, displayName: input.displayName.trim() });
    get().applyAuth(res);
  },

  logout: () => {
    useWorldStore.getState().disconnect();
    localStorage.removeItem(TOKEN_KEY);
    set({ token: null, bootstrap: null, status: "guest" });
  },

  refresh: async () => {
    if (!get().token) return;
    try {
      const bootstrap = await api.me();
      set({ bootstrap });
    } catch {
      /* 401 is handled by the unauthorized handler */
    }
  },

  setBootstrap: (bootstrap) => set({ bootstrap }),
}));

setTokenGetter(() => localStorage.getItem(TOKEN_KEY) || useAuthStore.getState().token);

let handlingUnauthorized = false;
setUnauthorizedHandler(() => {
  // Only treat as session expiry when we actually hold a token and are not mid-login.
  if (handlingUnauthorized) return;
  const state = useAuthStore.getState();
  if (state.status !== "ready" || !state.token) return;
  handlingUnauthorized = true;
  window.setTimeout(() => {
    handlingUnauthorized = false;
  }, 1500);
  state.logout();
});

registerRefreshHandler(() => {
  void useAuthStore.getState().refresh();
});

/** Convenience helper: apply any API response that carries a fresh bootstrap. */
export function applyBootstrapResponse(res: { bootstrap?: BootstrapResponse } | BootstrapResponse | null | undefined): void {
  if (!res) return;
  if ("bootstrap" in res && res.bootstrap) useAuthStore.getState().setBootstrap(res.bootstrap);
  else if ("profile" in res && "giftCatalog" in res) useAuthStore.getState().setBootstrap(res as BootstrapResponse);
}

/** Merge a single updated memory (comments / reactions / assets) into the bootstrap. */
export function mergeBootstrapMemory(memory: Partial<import("@little-us/types").Memory> & { id: string }): void {
  const cur = useAuthStore.getState().bootstrap;
  if (!cur) return;
  useAuthStore.getState().setBootstrap({
    ...cur,
    memories: cur.memories.map((m) =>
      m.id === memory.id
        ? {
            ...m,
            ...memory,
            assets: memory.assets ?? m.assets,
            comments: memory.comments ?? m.comments,
            reactions: memory.reactions ?? m.reactions,
            objects: memory.objects ?? m.objects,
          }
        : m,
    ),
  });
}

/** Patch a single gift (placements / equipment / customization) inside the bootstrap. */
export function mergeBootstrapGift(gift: Partial<import("@little-us/types").Gift> & { id: string }): void {
  const cur = useAuthStore.getState().bootstrap;
  if (!cur) return;
  useAuthStore.getState().setBootstrap({
    ...cur,
    gifts: cur.gifts.map((g) => (g.id === gift.id ? { ...g, ...gift } : g)),
  });
}
