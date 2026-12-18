import { useMemo, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { Coins, ExternalLink, Heart, LoaderCircle, MapPin, Plus, Sparkles, Store, Trash2, Wand2 } from "lucide-react";
import type { Gift, RoomZone } from "@little-us/types";
import { GIFT_CATEGORY_LABEL, WEARABLE_SLOT_LABEL, ZONE_LABEL, formatDateId } from "@little-us/shared";
import { useAuthStore, applyBootstrapResponse } from "../stores/authStore";
import { api, errorMessage } from "../services/api";
import { toast } from "../stores/toastStore";
import { EmptyState, ErrorNote, PageHead } from "../components/ui";
import { Modal } from "../components/Modal";
import { catalogForGift, categoryForGift, emojiForGift, rarityLabel } from "../components/gifts/giftUtils";

type Filter = "all" | "display" | "wearable" | "equipped" | "placed";

const PLACE_ROOMS: RoomZone[] = ["memory_room", "living", "bedroom", "kitchen", "bathroom", "garden"];

export function GiftCollectionPage() {
  const bootstrap = useAuthStore((s) => s.bootstrap)!;
  const { gifts, giftCatalog, members, profile } = bootstrap;
  const [filter, setFilter] = useState<Filter>("all");
  const [busy, setBusy] = useState<string | null>(null);
  const [placing, setPlacing] = useState<Gift | null>(null);
  const [placeRoom, setPlaceRoom] = useState<RoomZone>("memory_room");
  const [placeX, setPlaceX] = useState("9.6");
  const [placeZ, setPlaceZ] = useState("2.4");
  const [placeRotation, setPlaceRotation] = useState("0");
  const [placeError, setPlaceError] = useState<string | null>(null);

  const nameOf = (userId: string, fallback?: string) => {
    const m = members.find((x) => x.userId === userId);
    return m?.displayName || fallback || "Anggota";
  };

  const sorted = useMemo(
    () => [...gifts].sort((a, b) => b.givenDate.localeCompare(a.givenDate) || b.createdAt.localeCompare(a.createdAt)),
    [gifts],
  );

  const shown = sorted.filter((g) => {
    const cat = categoryForGift(g, giftCatalog);
    if (filter === "display") return cat === "display";
    if (filter === "wearable") return cat === "wearable";
    if (filter === "equipped") return Boolean(g.equipment);
    if (filter === "placed") return g.placements.length > 0;
    return true;
  });

  const totalPlacements = gifts.reduce((n, g) => n + g.placements.length, 0);
  const equippedCount = gifts.filter((g) => g.equipment).length;

  const openPlace = (gift: Gift) => {
    setPlaceError(null);
    setPlacing(gift);
    setPlaceRoom("memory_room");
    // Stagger default coordinates a little based on how many placements already exist.
    const n = totalPlacements;
    setPlaceX((9.2 + (n % 4) * 2.2).toFixed(1));
    setPlaceZ((2.2 + (Math.floor(n / 4) % 2) * 1.1).toFixed(1));
    setPlaceRotation("0");
  };

  const changeRoom = (room: RoomZone) => {
    setPlaceRoom(room);
    if (room === "memory_room") { setPlaceX("10.5"); setPlaceZ("2.4"); }
    else if (room === "garden") { setPlaceX("0"); setPlaceZ("7.4"); }
    else if (room === "living") { setPlaceX("0"); setPlaceZ("2.6"); }
    else if (room === "bedroom") { setPlaceX("-9"); setPlaceZ("-5.2"); }
    else if (room === "kitchen") { setPlaceX("10.5"); setPlaceZ("-5.0"); }
    else { setPlaceX("-10"); setPlaceZ("1.2"); }
  };

  const submitPlace = async (e: FormEvent) => {
    e.preventDefault();
    if (!placing) return;
    setPlaceError(null);
    const x = Number(placeX);
    const z = Number(placeZ);
    if (!Number.isFinite(x) || !Number.isFinite(z)) return setPlaceError("Koordinat pajangan tidak valid.");
    setBusy("place:" + placing.id);
    try {
      const res = await api.placeGift(placing.id, { room: placeRoom, x, z, rotation: Number(placeRotation) || 0 });
      applyBootstrapResponse(res);
      toast.success(`${placing.name} dipajang di ${ZONE_LABEL[res.placement.room] || res.placement.room}! Hadiah langsung terlihat di dunia berdua 🎁`);
      setPlacing(null);
    } catch (err) {
      setPlaceError(errorMessage(err));
    } finally {
      setBusy(null);
    }
  };

  const toggleEquip = async (gift: Gift) => {
    setBusy("equip:" + gift.id);
    try {
      const res = gift.equipment ? await api.unequipGift(gift.id) : await api.equipGift(gift.id);
      applyBootstrapResponse(res);
      toast.success(gift.equipment ? `${gift.name} dilepas dari karaktermu.` : `${gift.name} sekarang dipakai karaktermu! ✨`);
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(null);
    }
  };

  const deleteGift = async (gift: Gift) => {
    if (!window.confirm(`Hapus hadiah "${gift.name}" dari koleksi? Semua foto, cerita, dan pajangannya ikut terhapus. Tindakan ini tidak bisa dibatalkan.`)) return;
    setBusy("delete:" + gift.id);
    try {
      const res = await api.deleteGift(gift.id);
      applyBootstrapResponse(res);
      toast.info(`Hadiah "${gift.name}" dihapus dari koleksi.`);
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(null);
    }
  };

  return (
    <div>
      <PageHead
        eyebrow="Gift Collection"
        title="Koleksi Hadiah Kalian"
        desc="Catat setiap hadiah nyata yang kalian berikan — lengkap dengan foto, model 3D, dan kustomisasi. Hadiah baru langsung terlihat oleh pasangan tanpa perlu persetujuan."
        actions={
          <>
            <Link to="/gifts/display" className="btn btn-secondary btn-sm">🖼️ Gift Display Room</Link>
            <Link to="/gifts/catalog" className="btn btn-lav btn-sm"><Store size={15} /> Gift Catalog</Link>
            <Link to="/gifts/add" className="btn btn-primary"><Plus size={16} /> Tambah Hadiah Baru</Link>
          </>
        }
      />

      <div className="stat-grid mb-2">
        <div className="stat-card">
          <div className="stat-ico" style={{ background: "var(--pink)" }}>🎁</div>
          <div className="stat-val">{gifts.length}</div>
          <div className="stat-lbl">Total hadiah di koleksi</div>
        </div>
        <div className="stat-card">
          <div className="stat-ico" style={{ background: "var(--lav)" }}>💎</div>
          <div className="stat-val">{equippedCount}</div>
          <div className="stat-lbl">Wearable sedang dipakai</div>
        </div>
        <div className="stat-card">
          <div className="stat-ico" style={{ background: "var(--mint)" }}>🖼️</div>
          <div className="stat-val">{totalPlacements}</div>
          <div className="stat-lbl">Pajangan aktif di dunia</div>
        </div>
        <div className="stat-card">
          <div className="stat-ico" style={{ background: "var(--cream)" }}>📷</div>
          <div className="stat-val">{gifts.reduce((n, g) => n + g.assets.length, 0)}</div>
          <div className="stat-lbl">Foto hadiah tersimpan</div>
        </div>
      </div>

      <div className="tabs" style={{ flexWrap: "wrap" }}>
        <button className={`tab ${filter === "all" ? "tab-active" : ""}`} onClick={() => setFilter("all")}>Semua ({gifts.length})</button>
        <button className={`tab ${filter === "display" ? "tab-active" : ""}`} onClick={() => setFilter("display")}>🧸 Display</button>
        <button className={`tab ${filter === "wearable" ? "tab-active" : ""}`} onClick={() => setFilter("wearable")}>📿 Wearable</button>
        <button className={`tab ${filter === "equipped" ? "tab-active" : ""}`} onClick={() => setFilter("equipped")}>💎 Dipakai ({equippedCount})</button>
        <button className={`tab ${filter === "placed" ? "tab-active" : ""}`} onClick={() => setFilter("placed")}>🖼️ Dipajang</button>
      </div>

      {gifts.length === 0 ? (
        <EmptyState emoji="🎁" title="Koleksi hadiah masih kosong">
          <p style={{ margin: "0 0 0.9rem" }}>
            Mulai dari hadiah pertama kalian — misalnya boneka teddy “Our First Teddy Bear” — pilih model di katalog, atur warnanya, lalu pajang di dunia atau pakai sebagai aksesori.
          </p>
          <div className="row" style={{ justifyContent: "center" }}>
            <Link to="/gifts/catalog" className="btn btn-lav"><Store size={16} /> Lihat Katalog</Link>
            <Link to="/gifts/add" className="btn btn-primary"><Plus size={16} /> Tambah Hadiah Pertama</Link>
          </div>
        </EmptyState>
      ) : shown.length === 0 ? (
        <EmptyState emoji="🔎" title="Tidak ada hadiah di filter ini">
          <p style={{ margin: 0 }}>Coba pilih filter lain atau tambahkan hadiah baru ke koleksi.</p>
        </EmptyState>
      ) : (
        <div className="gift-grid">
          {shown.map((g) => {
            const cat = catalogForGift(g, giftCatalog);
            const category = categoryForGift(g, giftCatalog);
            const emoji = emojiForGift(g, giftCatalog);
            const cover = g.assets[0];
            const isWearable = category === "wearable";
            const equippedBy = g.equipment ? nameOf(g.equipment.userId) : null;
            const busyAny = busy !== null;
            return (
              <article key={g.id} className="gift-card">
                <Link to={`/gifts/${g.id}`} className="gift-cover" style={!cover ? { background: `linear-gradient(140deg, ${g.customization.color}66, ${cat.baseColors[1] || "#fff0d5"}88, #fff8fb)` } : undefined}>
                  {cover ? <img src={cover.url} alt={g.name} loading="lazy" /> : <span className="gift-emoji">{emoji}</span>}
                  <span className="badge badge-white" style={{ position: "absolute", left: 10, top: 10 }}>{isWearable ? "📿 Wearable" : "🧸 Display"}</span>
                  <span className="badge badge-cream tiny" style={{ position: "absolute", right: 10, top: 10 }}>{rarityLabel(cat.rarity)}</span>
                  {g.equipment ? <span className="badge badge-mint" style={{ position: "absolute", left: 10, bottom: 10 }}>💎 Dipakai {equippedBy}</span> : null}
                  {g.placements.length > 0 ? <span className="badge badge-lav" style={{ position: "absolute", right: 10, bottom: 10 }}>🖼️ {g.placements.length}× dipajang</span> : null}
                </Link>
                <div className="gift-body">
                  <div>
                    <Link to={`/gifts/${g.id}`} className="gift-name link-plain">{g.name}</Link>
                    <div className="tiny muted">{emoji} {GIFT_CATEGORY_LABEL[category]} · {cat.name}{cat.wearableSlot ? ` · ${WEARABLE_SLOT_LABEL[cat.wearableSlot]}` : ""}</div>
                  </div>
                  <div className="tiny" style={{ color: "#8a6a78" }}>
                    <strong>{nameOf(g.giverId, g.giverName)}</strong> → <strong>{nameOf(g.receiverId, g.receiverName)}</strong> · {formatDateId(g.givenDate)}
                  </div>
                  {g.message ? <div className="quote-box tiny" style={{ padding: "0.5rem 0.65rem" }}>“{g.message.length > 110 ? g.message.slice(0, 110) + "…" : g.message}”</div> : null}
                  <div className="gift-actions">
                    <Link to={`/gifts/${g.id}`} className="btn btn-soft btn-xs"><ExternalLink size={13} /> Detail</Link>
                    <Link to={`/gifts/customize/${g.id}`} className="btn btn-secondary btn-xs"><Wand2 size={13} /> Kustomisasi</Link>
                    {isWearable ? (
                      <button className="btn btn-xs btn-lav" disabled={busyAny} onClick={() => void toggleEquip(g)} title={g.equipment ? "Lepas dari karaktermu" : "Pakai di karaktermu (menggantikan slot yang sama)"}>
                        {busy === "equip:" + g.id ? <LoaderCircle className="spin" size={13} /> : <Sparkles size={13} />} {g.equipment ? "Lepas" : "Pakai"}
                      </button>
                    ) : (
                      <button className="btn btn-xs btn-mint" disabled={busyAny} onClick={() => openPlace(g)} title="Pajang hadiah di dunia 3D">
                        <MapPin size={13} /> Pajang
                      </button>
                    )}
                    <button className="btn btn-ghost btn-xs" style={{ color: "#b4536b" }} disabled={busyAny} onClick={() => void deleteGift(g)} title="Hapus hadiah dari koleksi">
                      {busy === "delete:" + g.id ? <LoaderCircle className="spin" size={13} /> : <Trash2 size={13} />}
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <div className="notice mt-2 small">
        <Heart size={14} style={{ verticalAlign: "-2px" }} /> Kepemilikan hadiah terpisah dari pajangannya: melepas pajangan atau melepas wearable tidak menghapus hadiah, foto, maupun ceritanya. Hanya tombol hapus (dengan konfirmasi) yang menghapus hadiah dari koleksi.
      </div>

      {/* Place gift modal */}
      <Modal open={placing !== null} onClose={() => setPlacing(null)} title={placing ? `Pajang “${placing.name}” di Dunia` : "Pajang Hadiah"}>
        {placing ? (
          <form className="col" onSubmit={submitPlace}>
            <div className="notice notice-mint small">
              Hadiah akan tampil sebagai objek 3D di dunia kalian berdua dan langsung tersinkron ke pasangan. Kamu tetap bisa menggesernya di Dunia 3D (mode Edit Rumah).
            </div>
            <label className="field">
              <span className="label">Ruangan</span>
              <select className="select" value={placeRoom} onChange={(e) => changeRoom(e.target.value as RoomZone)}>
                {PLACE_ROOMS.map((r) => (
                  <option key={r} value={r}>{ZONE_LABEL[r]}{r === "memory_room" ? " (Gift Display Room)" : ""}</option>
                ))}
              </select>
            </label>
            <div className="form-grid">
              <label className="field">
                <span className="label">Posisi X</span>
                <input className="input" type="number" step="0.5" value={placeX} onChange={(e) => setPlaceX(e.target.value)} required />
              </label>
              <label className="field">
                <span className="label">Posisi Z</span>
                <input className="input" type="number" step="0.5" value={placeZ} onChange={(e) => setPlaceZ(e.target.value)} required />
              </label>
              <label className="field">
                <span className="label">Rotasi (radian)</span>
                <input className="input" type="number" step="0.2" value={placeRotation} onChange={(e) => setPlaceRotation(e.target.value)} />
              </label>
            </div>
            <div className="tiny muted">
              Area Memory Room: X 4.8…18, Z -1.8…4.4 · Taman: Z 6.4…18.4 · Koordinat otomatis disesuaikan ke area ruangan.
            </div>
            <ErrorNote message={placeError} />
            <div className="row" style={{ justifyContent: "flex-end" }}>
              <button type="button" className="btn btn-ghost" onClick={() => setPlacing(null)}>Batal</button>
              <button type="submit" className="btn btn-primary" disabled={busy === "place:" + placing.id}>
                {busy === "place:" + placing.id ? <LoaderCircle className="spin" size={16} /> : <Coins size={16} />} Pajang Sekarang
              </button>
            </div>
          </form>
        ) : null}
      </Modal>
    </div>
  );
}
