import { useEffect, useState, type ReactNode } from "react";
import { Fish, Flower2, Layers, Play, X } from "lucide-react";
import type { ClientWorldSnapshot } from "../../stores/worldStore";
import { useWorldStore } from "../../stores/worldStore";
import { useAuthStore } from "../../stores/authStore";
import { toast } from "../../stores/toastStore";
import type { FlowerDefinition, InventoryItem } from "@little-us/types";

export type MinigameTab = "fishing" | "match" | "garden";

function useNow(active: boolean, ms = 200): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    setNow(Date.now());
    const t = window.setInterval(() => setNow(Date.now()), ms);
    return () => window.clearInterval(t);
  }, [active, ms]);
  return now;
}

const STATUS_TEXT: Record<string, string> = {
  waiting: "Menunggu...",
  ready: "Siap",
  bite: "Ikan menggigit!",
  caught: "Berhasil!",
  missed: "Kabur 😢",
};

// ── Fishing Together ─────────────────────────────────────────────────────────
function FishingView({ snapshot, myId }: { snapshot: ClientWorldSnapshot; myId: string }) {
  const bootstrap = useAuthStore((s) => s.bootstrap)!;
  const status = useWorldStore((s) => s.status);
  const send = useWorldStore((s) => s.send);
  const f = snapshot.minigame.fishing;
  const active = Boolean(f && (f.phase === "waiting" || f.phase === "bite"));
  const now = useNow(active, 100);
  const canPlay = status === "connected";
  const me = f?.participants[myId];
  const participants = f ? Object.entries(f.participants) : [];
  const fishInBag = bootstrap.inventory.filter((i: InventoryItem) => i.itemType === "fish" && i.quantity > 0);

  const join = () => {
    if (!send("fishing:join", {})) toast.error("Belum terhubung ke dunia.");
  };
  const reel = () => {
    if (!send("fishing:reel", {})) toast.error("Belum terhubung ke dunia.");
  };

  if (!f || f.phase === "idle") {
    return (
      <div className="col">
        <div className="fishing-stage waiting">
          <div className="fishing-water">🎣</div>
          <h3 style={{ margin: "0.2rem 0" }}>Fishing Together</h3>
          <p className="small" style={{ margin: "0 0 0.8rem" }}>
            Lempar pancing ke kolam bersama pasanganmu. Tunggu pelampung bergerak, lalu tarik pancing tepat waktu untuk menangkap ikan langka dan mengumpulkan koin!
          </p>
          <button className="btn btn-primary" onClick={join} disabled={!canPlay}><Play size={16} /> Mulai Memancing</button>
        </div>
        <div className="tiny muted">
          Ikan yang berhasil ditangkap masuk ke koleksi kalian dan memberi koin bersama. Pasanganmu bisa ikut bergabung selama ronde menunggu atau saat ikan menggigit.
        </div>
        <FishBag items={fishInBag} />
      </div>
    );
  }

  const remaining = f.phase === "bite" ? Math.max(0, f.deadline - now) : 0;
  const pct = f.phase === "bite" ? Math.max(0, Math.min(100, (remaining / 2400) * 100)) : 0;
  const showReel = f.phase === "bite" && me?.status === "bite";
  const isResult = f.phase === "result";

  return (
    <div className="col">
      <div className={`fishing-stage ${f.phase}`}>
        <div className="fishing-water">{f.phase === "waiting" ? "🎣" : f.phase === "bite" ? "🐟" : "🧺"}</div>
        <h3 style={{ margin: "0.2rem 0" }}>
          {f.phase === "waiting" ? "Pelampung terlihat tenang..." : f.phase === "bite" ? "Ada yang menggigit!" : "Ronde Selesai"}
        </h3>
        <p className="small" style={{ margin: "0 0 0.6rem" }}>{f.message}</p>
        {f.phase === "bite" ? (
          <>
            <button className="btn btn-primary btn-lg" onClick={reel} disabled={!showReel || remaining <= 0}>
              {showReel ? "🎣 TARIK PANCING SEKARANG!" : me?.status === "caught" ? "Sudah dapat! 🎉" : me?.status === "missed" ? "Terlambat..." : "Menunggu..."}
            </button>
            <div className="fishing-timer"><div style={{ width: `${pct}%` }} /></div>
          </>
        ) : null}
        {f.phase === "waiting" ? <div className="small" style={{ fontWeight: 800, opacity: 0.75 }}>Ronde #{f.round} · tunggu gigitan... jangan buru-buru ya 🤫</div> : null}
        {isResult ? (
          <button className="btn btn-primary" onClick={join} disabled={!canPlay}><Play size={16} /> Mancing Lagi</button>
        ) : null}
      </div>

      <div className="col" style={{ gap: "0.3rem" }}>
        {participants.map(([uid, p]) => (
          <div key={uid} className="fish-row">
            <span style={{ fontSize: "1.25rem" }}>{p.status === "caught" ? p.fishEmoji || "🐟" : p.status === "bite" ? "❗" : p.status === "missed" ? "💨" : "🎣"}</span>
            <div className="grow">
              <div className="strong small">{p.name}{uid === myId ? " (Kamu)" : ""}</div>
              <div className="tiny muted">
                {p.status === "caught" ? `${p.fishName || "Ikan"} · +${p.reward ?? 0} koin` : STATUS_TEXT[p.status] || p.status}
              </div>
            </div>
            {p.status === "caught" ? <span className="badge badge-mint tiny">+{p.reward ?? 0} 🪙</span> : null}
          </div>
        ))}
      </div>
      <FishBag items={fishInBag} />
    </div>
  );
}

function FishBag({ items }: { items: InventoryItem[] }) {
  const bootstrap = useAuthStore((s) => s.bootstrap)!;
  if (items.length === 0) return null;
  return (
    <div>
      <div className="label mb-1">🐠 Koleksi Ikan Kalian</div>
      <div className="row" style={{ gap: "0.35rem" }}>
        {items.map((it) => {
          const def = bootstrap.fishCatalog.find((f) => f.key === it.itemKey);
          return (
            <span key={it.id} className="badge badge-sky">
              {def?.emoji || "🐟"} {def?.name || it.itemKey} ×{it.quantity}
            </span>
          );
        })}
      </div>
    </div>
  );
}

// ── Memory Match ─────────────────────────────────────────────────────────────
function MatchView({ snapshot, myId }: { snapshot: ClientWorldSnapshot; myId: string }) {
  const status = useWorldStore((s) => s.status);
  const send = useWorldStore((s) => s.send);
  const m = snapshot.minigame.match;
  const active = Boolean(m && m.phase === "playing");
  const now = useNow(active, 150);
  const canPlay = status === "connected";
  const onlineCount = Object.values(snapshot.players).filter((p) => p.online).length;

  const start = () => {
    if (!send("match:start", {})) toast.error("Belum terhubung ke dunia.");
  };
  const end = () => {
    if (!send("match:end", {})) toast.error("Belum terhubung ke dunia.");
  };
  const flip = (cardId: number) => {
    if (!send("match:flip", { cardId })) toast.error("Belum terhubung ke dunia.");
  };

  if (!m || m.phase === "idle" || m.cards.length === 0) {
    return (
      <div className="col">
        <div className="mg-card center" style={{ background: "linear-gradient(150deg,#fff5f9,#f1e9fd)" }}>
          <div style={{ fontSize: "2.6rem" }}>🃏</div>
          <h3 style={{ margin: "0.2rem 0" }}>Memory Match</h3>
          <p className="small muted" style={{ margin: "0 0 0.8rem" }}>
            Permainan kartu bergiliran untuk berdua! Buka dua kartu setiap giliran dan temukan pasangan yang sama. Setiap pasangan benar bernilai 1 poin — pemain dengan poin terbanyak menang.
          </p>
          <button className="btn btn-lav" onClick={start} disabled={!canPlay}><Play size={16} /> Mulai Bermain</button>
          {onlineCount < 2 ? <div className="tiny muted mt-2">Ajak pasanganmu online agar bisa bermain bergiliran berdua. Sekarang kamu bisa mencoba sendirian dulu.</div> : null}
        </div>
      </div>
    );
  }

  const playerIds = Object.keys(m.names);
  const myTurn = m.phase === "playing" && m.turn === myId && now >= m.lockUntil;

  return (
    <div className="col">
      <div className="score-row">
        {playerIds.map((id) => (
          <span key={id} className={`score-pill ${m.phase === "playing" && m.turn === id ? "turn" : ""}`}>
            {m.names[id]}{id === myId ? " (Kamu)" : ""} · <strong>{m.scores[id] ?? 0}</strong> poin
            {m.phase === "playing" && m.turn === id ? " 🎯" : ""}
          </span>
        ))}
      </div>
      <div className="small center mb-1" style={{ fontWeight: 800, minHeight: "1.3rem" }}>
        {m.phase === "finished" ? m.message : myTurn ? "Giliranmu! Pilih dua kartu." : `${m.names[m.turn || ""] || "Pasanganmu"} sedang berpikir...`}
      </div>
      <div className="match-grid">
        {m.cards.map((card) => {
          const isFlipped = m.flipped.includes(card.id);
          const shown = card.matched || isFlipped;
          const disabled = m.phase !== "playing" || card.matched || isFlipped || !myTurn;
          return (
            <button
              key={card.id}
              className={`match-card ${card.matched ? "matched" : isFlipped ? "flipped" : ""}`}
              disabled={disabled}
              onClick={() => flip(card.id)}
              aria-label={shown ? card.label : "Kartu tertutup"}
            >
              <span>{shown ? card.emoji : "💗"}</span>
              {shown ? <span className="match-lbl">{card.label}</span> : null}
            </button>
          );
        })}
      </div>
      <div className="row mt-2" style={{ justifyContent: "center" }}>
        {m.phase === "playing" ? (
          <>
            <button className="btn btn-secondary btn-sm" onClick={start} disabled={!canPlay}>🔀 Acak Ulang</button>
            <button className="btn btn-danger btn-sm" onClick={end} disabled={!canPlay}><X size={14} /> Akhiri</button>
          </>
        ) : (
          <>
            <button className="btn btn-primary btn-sm" onClick={start} disabled={!canPlay}><Play size={15} /> Main Lagi</button>
            <button className="btn btn-ghost btn-sm" onClick={end} disabled={!canPlay}>Tutup Papan</button>
          </>
        )}
      </div>
      <div className="tiny muted center">
        {m.phase === "finished" ? m.message : "Cocok = 1 poin & giliran tetap. Tidak cocok = giliran pindah ke pasanganmu."}
      </div>
    </div>
  );
}

// ── Garden Together ──────────────────────────────────────────────────────────
const STAGE_LABEL: Record<string, string> = { empty: "Kosong", sprout: "Tunas", bud: "Kuncup", bloom: "Mekar" };

function GardenView({ snapshot, myId }: { snapshot: ClientWorldSnapshot; myId: string }) {
  const bootstrap = useAuthStore((s) => s.bootstrap)!;
  const status = useWorldStore((s) => s.status);
  const send = useWorldStore((s) => s.send);
  const plots = snapshot.minigame.garden.plots;
  const anyGrowing = plots.some((p) => p.stage !== "empty" && p.stage !== "bloom");
  const now = useNow(anyGrowing, 250);
  const canPlay = status === "connected";
  const [plantFor, setPlantFor] = useState<number | null>(null);
  const [seedKey, setSeedKey] = useState<string>(bootstrap.flowerCatalog[0]?.key || "daisy");
  const flowersInBag = bootstrap.inventory.filter((i) => i.itemType === "flower" && i.quantity > 0);
  const coins = snapshot.coins || bootstrap.couple?.coins || 0;

  const plant = (plotId: number, flower: FlowerDefinition) => {
    if (!send("garden:plant", { plotId, flowerKey: flower.key })) {
      toast.error("Belum terhubung ke dunia.");
      return;
    }
    setPlantFor(null);
  };
  const water = (plotId: number) => {
    if (!send("garden:water", { plotId })) toast.error("Belum terhubung ke dunia.");
  };
  const harvest = (plotId: number) => {
    if (!send("garden:harvest", { plotId })) toast.error("Belum terhubung ke dunia.");
  };

  return (
    <div className="col">
      <div className="row-between">
        <div className="small muted">Tanam benih, siram, lalu panen bunga untuk koin bersama. Menyiram bersama pasangan mempercepat pertumbuhan! 🌷</div>
      </div>
      <div className="garden-grid">
        {plots.map((p) => {
          const def = bootstrap.flowerCatalog.find((f) => f.key === p.flowerKey);
          const growing = p.stage === "sprout" || p.stage === "bud";
          const total = Math.max(1, p.readyAt - p.plantedAt);
          const pct = growing ? Math.max(0, Math.min(100, ((now - p.plantedAt) / total) * 100)) : p.stage === "bloom" ? 100 : 0;
          const watered = p.wateredBy.includes(myId);
          const art = p.stage === "empty" ? "🟫" : p.stage === "sprout" ? "🌱" : p.stage === "bloom" ? p.flowerEmoji || def?.emoji || "🌸" : p.flowerEmoji || def?.emoji || "🌷";
          const remainingSec = growing ? Math.max(0, Math.ceil((p.readyAt - now) / 1000)) : 0;
          return (
            <div key={p.id} className="plot">
              <div className={`plot-art ${p.stage === "empty" ? "empty-art" : ""}`} style={p.stage === "bloom" ? { fontSize: "2.7rem" } : undefined}>
                {art}
              </div>
              <div className="row-between" style={{ gap: 4 }}>
                <span className="strong small">Petak #{p.id + 1}</span>
                <span className={`badge tiny ${p.stage === "bloom" ? "badge-mint" : p.stage === "empty" ? "badge-white" : "badge-lav"}`}>{STAGE_LABEL[p.stage] || p.stage}</span>
              </div>
              <div className="tiny muted" style={{ minHeight: "1.9em" }}>
                {p.stage === "empty" ? "Siap ditanami" : `${p.flowerEmoji || "🌱"} ${p.flowerName || "Bunga"}`}
                {p.stage === "bloom" ? ` · +${def?.reward ?? "-"} koin` : growing ? ` · ±${remainingSec} dtk` : ""}
              </div>
              {p.stage !== "empty" ? (
                <div className="plot-bar"><div style={{ width: `${pct}%` }} /></div>
              ) : null}
              {p.stage !== "empty" ? (
                <div className="row" style={{ gap: 4 }}>
                  {p.wateredBy.length > 0 ? <span className="tiny" style={{ color: "#4b93c4", fontWeight: 800 }}>💧 Disiram{p.wateredBy.includes(myId) ? " kamu" : ""}</span> : null}
                </div>
              ) : null}

              {p.stage === "empty" ? (
                plantFor === p.id ? (
                  <div className="col" style={{ gap: 4 }}>
                    <select className="select input-sm" value={seedKey} onChange={(e) => setSeedKey(e.target.value)} aria-label="Pilih benih">
                      {bootstrap.flowerCatalog.map((f) => (
                        <option key={f.key} value={f.key}>
                          {f.emoji} {f.name} · {f.seedPrice} 🪙 · {f.growSeconds} dtk
                        </option>
                      ))}
                    </select>
                    <div className="row" style={{ gap: 4 }}>
                      <button
                        className="btn btn-primary btn-xs grow"
                        disabled={!canPlay || coins < (bootstrap.flowerCatalog.find((f) => f.key === seedKey)?.seedPrice ?? 0)}
                        onClick={() => {
                          const def = bootstrap.flowerCatalog.find((f) => f.key === seedKey);
                          if (def) plant(p.id, def);
                        }}
                      >
                        Tanam ({bootstrap.flowerCatalog.find((f) => f.key === seedKey)?.seedPrice ?? 0} 🪙)
                      </button>
                      <button className="btn btn-ghost btn-xs" onClick={() => setPlantFor(null)}>Batal</button>
                    </div>
                  </div>
                ) : (
                  <button className="btn btn-soft btn-xs" disabled={!canPlay} onClick={() => { setPlantFor(p.id); setSeedKey(bootstrap.flowerCatalog[0]?.key || "daisy"); }}>
                    <Flower2 size={13} /> Tanam
                  </button>
                )
              ) : null}

              {growing ? (
                <button className="btn btn-secondary btn-xs" disabled={!canPlay || watered} onClick={() => water(p.id)}>
                  💧 {watered ? "Sudah disiram" : "Siram"}
                </button>
              ) : null}

              {p.stage === "bloom" ? (
                <button className="btn btn-mint btn-xs" disabled={!canPlay} onClick={() => harvest(p.id)}>🧺 Panen</button>
              ) : null}
            </div>
          );
        })}
      </div>

      <div className="mg-card" style={{ padding: "0.7rem 0.8rem" }}>
        <div className="label mb-1">🌼 Daftar Benih</div>
        <div className="row" style={{ gap: "0.35rem" }}>
          {bootstrap.flowerCatalog.map((f) => (
            <span key={f.key} className="badge badge-cream" title={`Tumbuh ${f.growSeconds} detik`}>
              {f.emoji} {f.name} · {f.seedPrice} 🪙 → +{f.reward} 🪙
            </span>
          ))}
        </div>
      </div>
      {flowersInBag.length > 0 ? (
        <div>
          <div className="label mb-1">💐 Koleksi Bunga Kalian</div>
          <div className="row" style={{ gap: "0.35rem" }}>
            {flowersInBag.map((it) => {
              const def = bootstrap.flowerCatalog.find((f) => f.key === it.itemKey);
              return <span key={it.id} className="badge badge-mint">{def?.emoji || "🌸"} {def?.name || it.itemKey} ×{it.quantity}</span>;
            })}
          </div>
        </div>
      ) : null}
    </div>
  );
}

// ── Panel wrapper ────────────────────────────────────────────────────────────
export function MinigamePanel({
  initialTab = "fishing",
  onClose,
  onOpenWorld,
}: {
  initialTab?: MinigameTab;
  onClose?: () => void;
  onOpenWorld?: () => void;
}) {
  const [tab, setTab] = useState<MinigameTab>(initialTab);
  useEffect(() => setTab(initialTab), [initialTab]);
  const snapshot = useWorldStore((s) => s.snapshot);
  const status = useWorldStore((s) => s.status);
  const profile = useAuthStore((s) => s.bootstrap)!.profile;

  const tabs: { id: MinigameTab; label: string; icon: ReactNode }[] = [
    { id: "fishing", label: "Fishing", icon: <Fish size={14} /> },
    { id: "match", label: "Memory Match", icon: <Layers size={14} /> },
    { id: "garden", label: "Garden", icon: <Flower2 size={14} /> },
  ];

  return (
    <div className="col">
      <div className="row-between">
        <div className="tabs">
          {tabs.map((t) => (
            <button key={t.id} className={`tab ${tab === t.id ? "tab-active" : ""}`} onClick={() => setTab(t.id)}>
              <span className="icon-text">{t.icon} {t.label}</span>
            </button>
          ))}
        </div>
        {onClose ? (
          <button className="btn btn-ghost btn-icon btn-xs" onClick={onClose} aria-label="Tutup mini games"><X size={16} /></button>
        ) : null}
      </div>
      {status !== "connected" ? (
        <div className="notice notice-pink small">
          {status === "error" ? "Koneksi realtime terputus." : "Menghubungkan ke dunia real-time..."} Permainan berdua aktif setelah tersambung ke server.
        </div>
      ) : null}
      {tab === "fishing" ? <FishingView snapshot={snapshot} myId={profile.id} /> : null}
      {tab === "match" ? <MatchView snapshot={snapshot} myId={profile.id} /> : null}
      {tab === "garden" ? <GardenView snapshot={snapshot} myId={profile.id} /> : null}
      {onOpenWorld ? (
        <button className="btn btn-ghost btn-sm" onClick={onOpenWorld}>Buka Dunia 3D untuk melihat kolam &amp; taman 🌳</button>
      ) : null}
    </div>
  );
}
