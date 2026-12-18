import type { MemoryMatchState } from "@little-us/types";

const PAIRS = [
  { key: "sakura", emoji: "🌸", label: "Sakura" },
  { key: "teddy", emoji: "🧸", label: "Teddy" },
  { key: "strawberry", emoji: "🍓", label: "Stroberi" },
  { key: "moon", emoji: "🌙", label: "Bulan" },
  { key: "ribbon", emoji: "🎀", label: "Pita" },
  { key: "cake", emoji: "🍰", label: "Kue" },
  { key: "cat", emoji: "🐱", label: "Kucing" },
  { key: "letter", emoji: "💌", label: "Surat" },
];

export function createIdleMatch(): MemoryMatchState {
  return {
    phase: "idle",
    cards: [],
    flipped: [],
    scores: {},
    names: {},
    turn: null,
    startedBy: null,
    winner: null,
    message: "",
    lockUntil: 0,
  };
}

function shuffle<T>(arr: T[], random: () => number): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Create a fresh 16-card memory match for the players currently in the room. */
export function createMatch(players: { id: string; name: string }[], starterId: string, random: () => number = Math.random): MemoryMatchState {
  const deck = shuffle(
    PAIRS.flatMap((p) => [
      { pairKey: p.key, emoji: p.emoji, label: p.label },
      { pairKey: p.key, emoji: p.emoji, label: p.label },
    ]),
    random,
  ).map((c, i) => ({ id: i, ...c, matched: false, matchedBy: null as string | null }));
  const scores: Record<string, number> = {};
  const names: Record<string, string> = {};
  for (const p of players) {
    scores[p.id] = 0;
    names[p.id] = p.name;
  }
  return {
    phase: "playing",
    cards: deck,
    flipped: [],
    scores,
    names,
    turn: players.some((p) => p.id === starterId) ? starterId : players[0]?.id ?? null,
    startedBy: starterId,
    winner: null,
    message: "Temukan pasangan kartu yang sama. Yang paling banyak mencocokkan menang!",
    lockUntil: 0,
  };
}

export interface FlipOutcome {
  ok: boolean;
  state: MemoryMatchState;
  matched: boolean;
  message: string;
}

export function resolveLock(state: MemoryMatchState, now: number): boolean {
  if (state.phase !== "playing" || state.lockUntil === 0 || now < state.lockUntil) return false;
  state.lockUntil = 0;
  if (state.flipped.length >= 2) state.flipped = [];
  return true;
}

export function flipCard(state: MemoryMatchState | null, userId: string, cardId: number, now: number): FlipOutcome {
  if (!state || state.phase !== "playing") {
    return { ok: false, state: state ?? createIdleMatch(), matched: false, message: "Belum ada permainan yang berjalan." };
  }
  resolveLock(state, now);
  if (state.turn !== userId) return { ok: false, state, matched: false, message: "Sekarang giliran pasanganmu." };
  if (now < state.lockUntil) return { ok: false, state, matched: false, message: "Tunggu sebentar..." };
  if (!(userId in state.scores)) return { ok: false, state, matched: false, message: "Kamu bukan peserta permainan ini." };
  const card = state.cards.find((c) => c.id === cardId);
  if (!card) return { ok: false, state, matched: false, message: "Kartu tidak ditemukan." };
  if (card.matched) return { ok: false, state, matched: false, message: "Kartu itu sudah terbuka." };
  if (state.flipped.includes(cardId)) return { ok: false, state, matched: false, message: "Kartu itu sudah dipilih." };
  if (state.flipped.length >= 2) return { ok: false, state, matched: false, message: "Tunggu sebentar..." };

  state.flipped.push(cardId);
  if (state.flipped.length === 1) {
    state.message = `${state.names[userId] || "Pemain"} membuka kartu. Pilih satu lagi!`;
    return { ok: true, state, matched: false, message: state.message };
  }

  const [a, b] = state.flipped.map((id) => state.cards.find((c) => c.id === id)!);
  if (a.pairKey === b.pairKey) {
    a.matched = true;
    b.matched = true;
    a.matchedBy = userId;
    b.matchedBy = userId;
    state.scores[userId] = (state.scores[userId] || 0) + 1;
    state.flipped = [];
    state.message = `Cocok! ${a.emoji} ${a.label} — ${state.names[userId] || "Pemain"} mendapat 1 poin.`;
    const allMatched = state.cards.every((c) => c.matched);
    if (allMatched) {
      state.phase = "finished";
      const ids = Object.keys(state.scores);
      const best = Math.max(...ids.map((id) => state.scores[id] || 0));
      const winners = ids.filter((id) => (state.scores[id] || 0) === best);
      if (winners.length === 1) {
        state.winner = winners[0];
        state.turn = winners[0];
        state.message = `Selamat! ${state.names[winners[0]] || "Pemain"} menang dengan ${best} poin. 💗`;
      } else {
        state.winner = null;
        state.message = `Seri! Kalian sama-sama hebat dengan ${best} poin. 💞`;
      }
    }
    return { ok: true, state, matched: true, message: state.message };
  }

  // No match: briefly show both cards, then switch turns.
  state.lockUntil = now + 1100;
  const ids = Object.keys(state.scores);
  if (ids.length > 1) {
    const currentIdx = ids.indexOf(userId);
    state.turn = ids[(currentIdx + 1) % ids.length];
  }
  state.message = `Belum cocok. ${state.turn ? `Giliran ${state.names[state.turn] || "pasanganmu"}!` : ""}`;
  return { ok: true, state, matched: false, message: state.message };
}
