import { FISH_CATALOG } from "@little-us/shared";
import type { FishingState } from "@little-us/types";

export function createIdleFishing(): FishingState {
  return {
    phase: "idle",
    round: 0,
    participants: {},
    startedBy: null,
    roundStartedAt: 0,
    biteAt: 0,
    deadline: 0,
    message: "",
  };
}

/**
 * Add a player to the fishing round. Returns the updated state and whether a new
 * bite timer must be scheduled by the room.
 */
export function joinFishing(
  current: FishingState | null,
  user: { id: string; name: string },
  now: number,
  random: () => number = Math.random,
): { state: FishingState; scheduleBite: boolean; notice: string } {
  if (current && (current.phase === "waiting" || current.phase === "bite")) {
    if (current.participants[user.id]) {
      return { state: current, scheduleBite: false, notice: "Kamu sudah bersiap memancing." };
    }
    current.participants[user.id] = { name: user.name, status: "waiting" };
    return { state: current, scheduleBite: false, notice: `${user.name} ikut memancing!` };
  }
  const waitMs = 2600 + Math.floor(random() * 3600);
  const state: FishingState = {
    phase: "waiting",
    round: (current?.round ?? 0) + 1,
    participants: { [user.id]: { name: user.name, status: "waiting" } },
    startedBy: user.id,
    roundStartedAt: now,
    biteAt: now + waitMs,
    deadline: 0,
    message: "Pelampung sudah dilempar... tunggu ikan menggigit!",
  };
  return { state, scheduleBite: true, notice: "Memancing dimulai. Sabar menunggu gigitan ya!" };
}

/** Called when the bite timer fires. */
export function triggerBite(state: FishingState | null, now: number): FishingState | null {
  if (!state || state.phase !== "waiting") return state;
  state.phase = "bite";
  state.biteAt = now;
  state.deadline = now + 2400;
  for (const id of Object.keys(state.participants)) {
    if (state.participants[id].status === "waiting") state.participants[id].status = "bite";
  }
  state.message = "Ikan menggigit! Tarik pancingmu sekarang!";
  return state;
}

function pickFish(random: () => number) {
  const total = FISH_CATALOG.reduce((s, f) => s + f.chance, 0);
  let roll = random() * total;
  for (const fish of FISH_CATALOG) {
    roll -= fish.chance;
    if (roll <= 0) return fish;
  }
  return FISH_CATALOG[0];
}

export interface ReelOutcome {
  ok: boolean;
  state: FishingState;
  caught?: { fishKey: string; fishName: string; fishEmoji: string; reward: number; weight: number };
  message: string;
}

export function reelFishing(
  state: FishingState | null,
  userId: string,
  now: number,
  random: () => number = Math.random,
): ReelOutcome {
  if (!state) return { ok: false, state: createIdleFishing(), message: "Belum ada permainan memancing." };
  const participant = state.participants[userId];
  if (!participant) return { ok: false, state, message: "Kamu belum ikut memancing." };
  if (state.phase !== "bite") {
    const msg = state.phase === "waiting" ? "Sabar... ikan belum menggigit." : "Tidak ada ikan yang bisa ditarik sekarang.";
    return { ok: false, state, message: msg };
  }
  if (participant.status !== "bite") {
    return { ok: false, state, message: "Kamu sudah melewatkan ikan ini." };
  }
  if (now > state.deadline) {
    participant.status = "missed";
    state.message = "Terlambat! Ikan langsung kabur.";
    return { ok: false, state, message: state.message };
  }
  const fish = pickFish(random)!;
  participant.status = "caught";
  participant.fishKey = fish.key;
  participant.fishName = fish.name;
  participant.fishEmoji = fish.emoji;
  participant.reward = fish.reward;
  const weight = +(fish.minWeight + random() * fish.minWeight).toFixed(1);
  state.message = `${participant.name} menangkap ${fish.emoji} ${fish.name}! +${fish.reward} koin`;
  return {
    ok: true,
    state,
    caught: { fishKey: fish.key, fishName: fish.name, fishEmoji: fish.emoji, reward: fish.reward, weight },
    message: state.message,
  };
}

/** Close the bite window and move to the result phase. */
export function finishFishingRound(state: FishingState | null, now: number): FishingState | null {
  if (!state || state.phase !== "bite") return state;
  let missed = 0;
  for (const id of Object.keys(state.participants)) {
    if (state.participants[id].status === "bite" && now > state.deadline) {
      state.participants[id].status = "missed";
      missed++;
    }
  }
  state.phase = "result";
  const caught = Object.values(state.participants).filter((p) => p.status === "caught").length;
  if (caught === 0) state.message = "Belum ada yang berhasil menangkap ikan. Coba lagi, ya!";
  else if (missed > 0) state.message = "Satu ikan berhasil ditangkap, satu lagi kabur. Main lagi yuk!";
  else state.message = "Hebat! Ikan-ikan itu masuk ke koleksi kalian. 🎣";
  return state;
}

export function hasPendingBite(state: FishingState | null, now: number): boolean {
  return Boolean(state && state.phase === "bite" && now > state.deadline);
}
