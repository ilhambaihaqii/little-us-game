import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { ExternalLink, Heart, MessageCircle, Move, RotateCcw, RotateCw, Smile, Undo2, X } from "lucide-react";
import type { ClientWorldSnapshot } from "../../stores/worldStore";
import type { SceneSelection } from "../../game/world/WorldScene";
import type { CoupleMember, Gift, InteractionType, Memory } from "@little-us/types";
import { FURNITURE_BY_ID, INTERACTIONS, MEMORY_OBJECT_MAP, PET_ACTIONS, ZONE_LABEL, petMood } from "@little-us/shared";
import { useWorldStore } from "../../stores/worldStore";
import { api, errorMessage } from "../../services/api";
import { applyBootstrapResponse } from "../../stores/authStore";
import { toast } from "../../stores/toastStore";
import { StatBar } from "../ui";

const HELD = new Set(["hug", "hold_hands", "dance", "sit", "kiss"]);

export function SelectionCard({
  sel,
  snapshot,
  profileId,
  members,
  gifts,
  memories,
  onClose,
  onOpenPanel,
  onRequestInteraction,
  onCancelInteraction,
  onMoveToEditor,
}: {
  sel: SceneSelection;
  snapshot: ClientWorldSnapshot;
  profileId: string;
  members: CoupleMember[];
  gifts: Gift[];
  memories: Memory[];
  onClose: () => void;
  onOpenPanel: (p: "chat" | "emotes" | "interactions") => void;
  onRequestInteraction: (type: InteractionType) => void;
  onCancelInteraction: () => void;
  onMoveToEditor: (sel: SceneSelection) => void;
}) {
  const send = useWorldStore((s) => s.send);

  const frame = (emoji: string, title: string, subtitle: string, body: ReactNode) => (
    <div className="sel-card" onClick={(e) => e.stopPropagation()}>
      <div className="row-between" style={{ alignItems: "flex-start" }}>
        <div className="sel-title">
          <span className="t-emoji">{emoji}</span>
          <span style={{ minWidth: 0 }}>
            <span style={{ display: "block", lineHeight: 1.2 }}>{title}</span>
            <span className="tiny muted" style={{ fontWeight: 700 }}>{subtitle}</span>
          </span>
        </div>
        <button className="btn btn-ghost btn-icon btn-xs" onClick={onClose} aria-label="Tutup pilihan"><X size={15} /></button>
      </div>
      {body}
    </div>
  );

  if (sel.kind === "partner") {
    const p = snapshot.players[sel.id];
    if (!p) return null;
    const member = members.find((m) => m.userId === sel.id);
    const me = snapshot.players[profileId];
    const myActive = me?.interaction || "";
    const partnerHeld = HELD.has(p.interaction);
    const name = p.name || member?.displayName || "Pasanganmu";
    return frame("💗", name, p.online ? "Pasanganmu · online" : "Pasanganmu · offline", (
      <>
        {!p.online ? <div className="notice small mt-1">Pasanganmu sedang offline. Kamu tetap bisa menjelajah dan menata dunia.</div> : null}
        <div className="sel-actions">
          <button className="btn btn-soft btn-sm" onClick={() => onOpenPanel("chat")}><MessageCircle size={15} /> Chat</button>
          <button className="btn btn-secondary btn-sm" onClick={() => onOpenPanel("emotes")}><Smile size={15} /> Emote</button>
          {INTERACTIONS.map((it) => (
            <button
              key={it.type}
              className="btn btn-secondary btn-sm"
              disabled={!p.online}
              onClick={() => onRequestInteraction(it.type)}
              title={it.description}
            >
              {it.emoji} {it.label}
            </button>
          ))}
          {HELD.has(myActive) && p.online ? (
            <button className="btn btn-danger btn-sm" onClick={onCancelInteraction}><X size={15} /> Hentikan Interaksi</button>
          ) : null}
          {partnerHeld && !HELD.has(myActive) ? (
            <button className="btn btn-danger btn-sm" onClick={onCancelInteraction}><X size={15} /> Lepaskan Pelukan</button>
          ) : null}
        </div>
      </>
    ));
  }

  if (sel.kind === "pet") {
    const pet = snapshot.pets[sel.id];
    if (!pet) return null;
    const mood = petMood(pet);
    return frame("🐾", pet.name, `${pet.species === "cat" ? "Kucing" : pet.species === "dog" ? "Anjing" : "Kelinci"} · ${mood.emoji} ${mood.label}`, (
      <>
        <div className="col mt-1" style={{ gap: "0.3rem" }}>
          <StatBar label="Kenyang" value={pet.hunger} color="#F7C873" />
          <StatBar label="Senang" value={pet.happiness} color="#F29BB8" />
          <StatBar label="Bersih" value={pet.cleanliness} color="#8FCBE8" />
        </div>
        <div className="sel-actions">
          {PET_ACTIONS.map((a) => (
            <button key={a.action} className="btn btn-secondary btn-sm" title={a.description} onClick={() => send("pet:action", { petId: pet.id, action: a.action })}>
              {a.emoji} {a.label}
            </button>
          ))}
        </div>
        {pet.followingUserId === profileId ? <div className="tiny muted mt-1">🐾 {pet.name} sedang mengikutimu berkeliling dunia.</div> : null}
      </>
    ));
  }

  if (sel.kind === "furniture") {
    const f = snapshot.furniture[sel.id];
    if (!f) return null;
    const cat = FURNITURE_BY_ID[f.catalogId];
    const rotate = (delta: number) => send("furniture:update", { id: f.id, rotation: f.rotation + delta });
    return frame(cat?.category === "lighting" ? "💡" : "🛋️", f.name, `${cat?.name || "Furnitur"} · ${ZONE_LABEL[f.room] || f.room}`, (
      <>
        <div className="row mt-2" style={{ gap: "0.35rem" }}>
          <button className="btn btn-secondary btn-sm" onClick={() => rotate(-Math.PI / 8)}><RotateCcw size={15} /> Putar</button>
          <button className="btn btn-secondary btn-sm" onClick={() => rotate(Math.PI / 8)}><RotateCw size={15} /> Putar</button>
          <button className="btn btn-soft btn-sm" onClick={() => onMoveToEditor(sel)}><Move size={15} /> Geser di Editor</button>
          <button className="btn btn-danger btn-sm" onClick={() => send("furniture:update", { id: f.id, placed: false })}><Undo2 size={15} /> Angkat</button>
        </div>
        {cat && cat.palette.length > 1 ? (
          <div className="row mt-2" style={{ gap: "0.4rem" }}>
            <span className="tiny muted strong">Warna:</span>
            {cat.palette.map((c) => (
              <button
                key={c}
                className={`swatch ${f.color.toLowerCase() === c.toLowerCase() ? "swatch-active" : ""}`}
                style={{ background: c, width: 26, height: 26 }}
                onClick={() => send("furniture:update", { id: f.id, color: c })}
                aria-label={`Ubah warna ke ${c}`}
              />
            ))}
          </div>
        ) : null}
      </>
    ));
  }

  if (sel.kind === "gift") {
    const pl = snapshot.giftPlacements[sel.id];
    if (!pl) return null;
    const gift = gifts.find((g) => g.id === pl.giftId);
    if (!gift) return null;
    const remove = async () => {
      try {
        const res = await api.removeGiftPlacement(gift.id, pl.id);
        applyBootstrapResponse(res);
        toast.success("Pajangan dilepas. Hadiah, foto, dan ceritanya tetap aman di koleksi 💝");
        onClose();
      } catch (err) {
        toast.error(errorMessage(err));
      }
    };
    return frame("🎁", gift.name, `${gift.catalogName || "Hadiah"} · dipajang di ${ZONE_LABEL[pl.room] || pl.room}`, (
      <>
        {gift.message ? <div className="quote-box small mt-2">“{gift.message}”</div> : null}
        <div className="sel-actions">
          <Link to={`/gifts/${gift.id}`} className="btn btn-primary btn-sm" onClick={onClose}><ExternalLink size={15} /> Lihat Detail Hadiah</Link>
          <button className="btn btn-danger btn-sm" onClick={remove}><Undo2 size={15} /> Lepas Pajangan</button>
        </div>
        <div className="tiny muted mt-1">Melepas pajangan hanya menghapus objek 3D di dunia. Hadiah &amp; fotonya tetap tersimpan di Gift Collection.</div>
      </>
    ));
  }

  if (sel.kind === "memoryObject") {
    const obj = snapshot.memoryObjects[sel.id];
    if (!obj) return null;
    const def = MEMORY_OBJECT_MAP[obj.objectType];
    const memory = memories.find((m) => m.id === obj.memoryId);
    return frame(def?.emoji || "💗", obj.label || memory?.title || def?.label || "Objek Kenangan", `${def?.label || "Objek"} · ${obj.zone === "garden" ? "Memory Garden" : "Memory Room"}`, (
      <>
        {memory ? (
          <div className="small muted mt-1">
            Dari kenangan: <strong>{memory.title}</strong> · {memory.eventDate}
          </div>
        ) : null}
        <div className="sel-actions">
          <button className="btn btn-soft btn-sm" onClick={() => onMoveToEditor(sel)}><Move size={15} /> Atur Posisi &amp; Ukuran</button>
          {memory ? <Link to="/memories" className="btn btn-secondary btn-sm" onClick={onClose}><Heart size={15} /> Buka Kenangannya</Link> : null}
        </div>
        <div className="tiny muted mt-1">Menghapus objek 3D tidak akan menghapus kenangan asli maupun foto/videonya.</div>
      </>
    ));
  }

  return null;
}
