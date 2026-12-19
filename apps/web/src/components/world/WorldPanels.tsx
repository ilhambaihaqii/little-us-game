import { useEffect, useRef, useState, type FormEvent, type PointerEvent as ReactPointerEvent } from "react";
import { Heart, Send, X } from "lucide-react";
import type { CharacterAnimation, ChatMessage, CoupleMember, InteractionType, Pet } from "@little-us/types";
import { EMOJIS, INTERACTIONS, PET_ACTIONS, petMood } from "@little-us/shared";
import { useWorldStore } from "../../stores/worldStore";
import { Modal } from "../Modal";
import { Avatar, StatBar } from "../ui";

// ── Chat ─────────────────────────────────────────────────────────────────────
export function ChatPanel({
  chat,
  myId,
  members,
  onSend,
  onClose,
}: {
  chat: ChatMessage[];
  myId: string;
  members: CoupleMember[];
  onSend: (text: string) => void;
  onClose: () => void;
}) {
  const [text, setText] = useState("");
  const listRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [chat.length]);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const t = text.trim().slice(0, 160);
    if (!t) return;
    onSend(t);
    setText("");
  };

  const nameOf = (m: ChatMessage) => members.find((x) => x.userId === m.userId)?.displayName || m.name || "Seseorang";

  return (
    <div className="side-panel side-left">
      <div className="side-head">
        <span>💬 Obrolan Berdua</span>
        <button className="btn btn-ghost btn-icon btn-xs" onClick={onClose} aria-label="Tutup chat"><X size={16} /></button>
      </div>
      <div className="side-body">
        <div className="chat-list" ref={listRef}>
          {chat.length === 0 ? (
            <div className="empty small">Belum ada pesan. Sapa pasanganmu dengan sesuatu yang manis 💗</div>
          ) : (
            chat.map((m) => {
              if (m.kind === "system") {
                return (
                  <div key={m.id} className="chat-msg system">
                    <div className="chat-bubble">{m.text}</div>
                  </div>
                );
              }
              const mine = m.userId === myId;
              return (
                <div key={m.id} className={`chat-msg ${mine ? "mine" : ""}`}>
                  <span className="chat-name">{mine ? "Kamu" : nameOf(m)}</span>
                  <div className="chat-bubble">{m.text}</div>
                </div>
              );
            })
          )}
        </div>
      </div>
      <form className="chat-form" onSubmit={submit}>
        <input
          className="input input-sm"
          placeholder="Tulis pesan manis..."
          value={text}
          maxLength={160}
          onChange={(e) => setText(e.target.value)}
          aria-label="Pesan chat"
        />
        <button className="btn btn-primary btn-icon btn-sm" type="submit" aria-label="Kirim" disabled={!text.trim()}>
          <Send size={15} />
        </button>
      </form>
    </div>
  );
}

// ── Emotes ───────────────────────────────────────────────────────────────────
export function EmotePanel({ onPick, onClose }: { onPick: (emoji: string) => void; onClose: () => void }) {
  return (
    <div className="side-panel side-left" style={{ bottom: "auto", maxHeight: "60vh" }}>
      <div className="side-head">
        <span>😊 Kirim Emote</span>
        <button className="btn btn-ghost btn-icon btn-xs" onClick={onClose} aria-label="Tutup emote"><X size={16} /></button>
      </div>
      <div className="side-body">
        <div className="emote-grid">
          {EMOJIS.map((e) => (
            <button key={e} className="emote-btn" onClick={() => onPick(e)} aria-label={`Emote ${e}`}>{e}</button>
          ))}
        </div>
        <div className="tiny muted mt-2">Emote akan muncul di atas kepalamu dan dilihat pasangan secara real-time.</div>
      </div>
    </div>
  );
}

// ── Solo actions (new character animations) ─────────────────────────────────
const SOLO_ACTIONS: { anim: CharacterAnimation; label: string; emoji: string; ms: number; key?: string }[] = [
  { anim: "jump", label: "Lompat", emoji: "🤸", ms: 950, key: "Spasi" },
  { anim: "wave", label: "Lambai", emoji: "👋", ms: 2300, key: "Q" },
  { anim: "dance", label: "Menari", emoji: "💃", ms: 3200 },
  { anim: "happy", label: "Senang", emoji: "😄", ms: 1700, key: "H" },
  { anim: "sad", label: "Sedih", emoji: "😢", ms: 2700, key: "J" },
  { anim: "sleep", label: "Tidur", emoji: "😴", ms: 3600, key: "Z" },
  { anim: "interact", label: "Interaksi", emoji: "✨", ms: 1500, key: "E" },
];

export function ActionPanel({ onAction, onClose }: { onAction: (anim: CharacterAnimation, ms: number) => void; onClose: () => void }) {
  return (
    <div className="side-panel side-left" style={{ bottom: "auto", maxHeight: "60vh" }}>
      <div className="side-head">
        <span>🎭 Aksi & Gerakan</span>
        <button className="btn btn-ghost btn-icon btn-xs" onClick={onClose} aria-label="Tutup aksi"><X size={16} /></button>
      </div>
      <div className="side-body">
        <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: "0.5rem" }}>
          {SOLO_ACTIONS.map((a) => (
            <button
              key={a.anim}
              className="btn btn-soft"
              style={{ justifyContent: "flex-start", gap: "0.5rem", padding: "0.55rem 0.7rem" }}
              onClick={() => onAction(a.anim, a.ms)}
              title={a.key ? `${a.label} (tombol ${a.key})` : a.label}
            >
              <span style={{ fontSize: "1.2rem" }}>{a.emoji}</span>
              <span style={{ flex: 1, textAlign: "left" }}>{a.label}</span>
              {a.key ? <span className="tiny muted">{a.key}</span> : null}
            </button>
          ))}
        </div>
        <div className="tiny muted mt-2">
          Gerakan juga bisa dipicu lewat keyboard saat bermain: Spasi lompat, Q lambai, E interaksi, H senang, J sedih, Z tidur. Aksi terlihat oleh pasangan secara real-time.
        </div>
      </div>
    </div>
  );
}

// ── Interactions ─────────────────────────────────────────────────────────────
export function InteractionsPanel({
  partnerName,
  partnerOnline,
  activeInteraction,
  onRequest,
  onCancel,
  onClose,
}: {
  partnerName: string;
  partnerOnline: boolean;
  activeInteraction: string;
  onRequest: (type: InteractionType) => void;
  onCancel: () => void;
  onClose: () => void;
}) {
  const busy = activeInteraction !== "" && activeInteraction !== "wave";
  return (
    <div className="side-panel side-right" style={{ bottom: "auto", maxHeight: "72vh" }}>
      <div className="side-head">
        <span>💞 Interaksi dengan {partnerName}</span>
        <button className="btn btn-ghost btn-icon btn-xs" onClick={onClose} aria-label="Tutup interaksi"><X size={16} /></button>
      </div>
      <div className="side-body">
        {!partnerOnline ? (
          <div className="notice small mb-2">Pasanganmu sedang offline. Interaksi bisa dilakukan saat kalian berdua online di dunia.</div>
        ) : null}
        {busy ? (
          <button className="btn btn-danger btn-block btn-sm mb-2" onClick={onCancel}>
            <X size={15} /> Hentikan Interaksi ({INTERACTIONS.find((i) => i.type === activeInteraction)?.label || activeInteraction})
          </button>
        ) : null}
        <div className="action-list">
          {INTERACTIONS.map((it) => (
            <button key={it.type} className="action-row" disabled={!partnerOnline} onClick={() => onRequest(it.type)}>
              <span className="a-emoji">{it.emoji}</span>
              <span className="grow">
                <span>{it.label}</span>
                <br />
                <span className="a-desc">{it.description}</span>
              </span>
              {it.requiresConsent ? <span className="badge badge-lav tiny">perlu izin</span> : <span className="badge badge-mint tiny">langsung</span>}
            </button>
          ))}
        </div>
        <div className="tiny muted mt-2">
          Interaksi yang butuh izin akan dikirim sebagai permintaan ke pasanganmu. Setelah diterima, kalian akan berpose bersama. Berjalan/Menekan “Hentikan” akan mengakhiri interaksi.
        </div>
      </div>
    </div>
  );
}

// ── Pets quick panel ─────────────────────────────────────────────────────────
export function PetsPanel({
  pets,
  myId,
  onAction,
  onSelect,
  onClose,
}: {
  pets: Pet[];
  myId: string;
  onAction: (petId: string, action: string) => void;
  onSelect: (petId: string) => void;
  onClose: () => void;
}) {
  return (
    <div className="side-panel side-right">
      <div className="side-head">
        <span>🐾 Hewan Peliharaan</span>
        <button className="btn btn-ghost btn-icon btn-xs" onClick={onClose} aria-label="Tutup pets"><X size={16} /></button>
      </div>
      <div className="side-body col">
        {pets.length === 0 ? (
          <div className="empty small">Belum ada hewan peliharaan. Adopsi di halaman Pet Collection 🐱</div>
        ) : (
          pets.map((p) => {
            const mood = petMood(p);
            return (
              <div key={p.id} className="card card-pad" style={{ padding: "0.7rem", borderRadius: 18 }}>
                <div className="row-between" style={{ marginBottom: 4 }}>
                  <button className="btn btn-ghost btn-xs" style={{ fontWeight: 800, padding: 0, fontSize: "0.92rem" }} onClick={() => onSelect(p.id)}>
                    {p.name} <span className="muted small">· {mood.emoji} {mood.label}</span>
                  </button>
                  {p.followingUserId === myId ? <span className="badge badge-mint tiny">mengikutimu</span> : null}
                </div>
                <div className="col" style={{ gap: "0.3rem" }}>
                  <StatBar label="Kenyang" value={p.hunger} color="#F7C873" />
                  <StatBar label="Senang" value={p.happiness} color="#F29BB8" />
                  <StatBar label="Bersih" value={p.cleanliness} color="#8FCBE8" />
                </div>
                <div className="row mt-1" style={{ gap: "0.3rem" }}>
                  {PET_ACTIONS.map((a) => (
                    <button key={a.action} className="btn btn-secondary btn-xs" onClick={() => onAction(p.id, a.action)} title={a.description}>
                      {a.emoji} {a.label}
                    </button>
                  ))}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}

// ── Virtual joystick ─────────────────────────────────────────────────────────
export function Joystick({ onChange }: { onChange: (x: number, y: number) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const active = useRef<number | null>(null);

  const update = (clientX: number, clientY: number) => {
    const el = ref.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const cx = r.left + r.width / 2;
    const cy = r.top + r.height / 2;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const max = r.width * 0.34;
    const len = Math.hypot(dx, dy);
    if (len > max) {
      dx = (dx / len) * max;
      dy = (dy / len) * max;
    }
    setKnob({ x: dx, y: dy });
    onChange(dx / max, -dy / max);
  };

  const down = (e: ReactPointerEvent<HTMLDivElement>) => {
    active.current = e.pointerId;
    e.currentTarget.setPointerCapture(e.pointerId);
    update(e.clientX, e.clientY);
  };
  const move = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (active.current !== e.pointerId) return;
    update(e.clientX, e.clientY);
  };
  const up = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (active.current !== e.pointerId) return;
    active.current = null;
    setKnob({ x: 0, y: 0 });
    onChange(0, 0);
  };

  return (
    <div
      ref={ref}
      className="joystick"
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
      aria-label="Joystick gerak"
    >
      <div className="joystick-hint">GERAK</div>
      <div className="joy-knob" style={{ transform: `translate(${knob.x}px, ${knob.y}px)` }} />
    </div>
  );
}

// ── Incoming interaction request modal ───────────────────────────────────────
export function InteractionRequestModal() {
  const req = useWorldStore((s) => s.interactionRequest);
  const respond = useWorldStore((s) => s.respondInteraction);
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    if (!req) return;
    setNow(Date.now());
    const t = window.setInterval(() => setNow(Date.now()), 500);
    return () => window.clearInterval(t);
  }, [req]);

  useEffect(() => {
    if (!req) return;
    // Requests expire server-side after 20s; hide the dialog slightly after that.
    if (now - req.at > 20500) useWorldStore.getState().clearInteractionRequest();
  }, [now, req]);

  if (!req) return null;
  const def = INTERACTIONS.find((i) => i.type === req.type);
  const remaining = Math.max(0, Math.ceil((20000 - (now - req.at)) / 1000));
  return (
    <Modal open onClose={() => respond(false)} hideClose>
      <div className="modal-request">
        <div className="req-emoji">{def?.emoji || "💗"}</div>
        <div className="eyebrow">Permintaan interaksi</div>
        <h2>{req.fromName} ingin {def?.label.toLowerCase() || "berinteraksi"} bersamamu</h2>
        <p className="muted small">{def?.description} Kamu bebas menerima atau menolak dengan lembut.</p>
        <div className="row" style={{ justifyContent: "center", marginTop: "1rem" }}>
          <button className="btn btn-secondary" onClick={() => respond(false)}>Tolak dengan lembut</button>
          <button className="btn btn-primary" onClick={() => respond(true)}><Heart size={16} /> Terima</button>
        </div>
        <div className="tiny faint mt-2">Permintaan berlaku {remaining} detik lagi.</div>
      </div>
    </Modal>
  );
}

export { Avatar };
