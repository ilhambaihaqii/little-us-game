import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  CalendarDays,
  Camera,
  Heart,
  History,
  LoaderCircle,
  MapPin,
  Pencil,
  Save,
  Sparkles,
  Trash2,
  Undo2,
  Wand2,
} from "lucide-react";
import type { Gift, GiftAsset, RoomZone } from "@little-us/types";
import {
  GIFT_CATEGORY_LABEL,
  GIFT_MODEL_LABELS,
  LIMITS,
  WEARABLE_SLOT_LABEL,
  ZONE_LABEL,
  formatDateId,
} from "@little-us/shared";
import { useAuthStore, applyBootstrapResponse } from "../stores/authStore";
import { api, errorMessage } from "../services/api";
import { toast } from "../stores/toastStore";
import { ThreePreview } from "../components/ThreePreview";
import { ErrorNote, PageHead, formatDateTime } from "../components/ui";
import { catalogForGift, categoryForGift, emojiForGift, giftPreviewFor, modelTypeForGift, rarityLabel } from "../components/gifts/giftUtils";

const PLACE_ROOMS: RoomZone[] = ["memory_room", "living", "bedroom", "kitchen", "bathroom", "garden"];

const HISTORY_LABEL: Record<string, string> = {
  created: "Hadiah ditambahkan ke koleksi",
  updated: "Detail hadiah diperbarui",
  customized: "Model 3D dikustomisasi",
  placed: "Dipajang di dunia",
  placement_removed: "Pajangan dilepas (hadiah tetap aman)",
  equipped: "Dipakai oleh karakter",
  unequipped: "Dilepas dari karakter",
  photo_added: "Foto ditambahkan",
  photo_removed: "Foto dihapus",
};

export function GiftDetailPage() {
  const bootstrap = useAuthStore((s) => s.bootstrap)!;
  const { gifts, giftCatalog, giftHistory, members, profile } = bootstrap;
  const { id } = useParams();
  const navigate = useNavigate();
  const gift: Gift | undefined = gifts.find((g) => g.id === id);

  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Edit details
  const [editOpen, setEditOpen] = useState(false);
  const [eName, setEName] = useState("");
  const [eDate, setEDate] = useState("");
  const [eGiver, setEGiver] = useState("");
  const [eReceiver, setEReceiver] = useState("");
  const [eMessage, setEMessage] = useState("");
  const [eStory, setEStory] = useState("");

  // Placement form
  const [placeRoom, setPlaceRoom] = useState<RoomZone>("memory_room");
  const [placeX, setPlaceX] = useState("10.5");
  const [placeZ, setPlaceZ] = useState("2.4");
  const [placeRotation, setPlaceRotation] = useState("0");

  const loadEdit = (g: Gift) => {
    setEName(g.name);
    setEDate(g.givenDate);
    setEGiver(g.giverId);
    setEReceiver(g.receiverId);
    setEMessage(g.message);
    setEStory(g.story);
  };

  useEffect(() => {
    if (gift) loadEdit(gift);
    setEditOpen(false);
    setError(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gift?.id]);

  const previewContent = useMemo(() => (gift ? giftPreviewFor(gift, giftCatalog) : null), [gift, giftCatalog]);

  if (!gift) {
    return (
      <div>
        <PageHead eyebrow="Gift Detail" title="Hadiah tidak ditemukan" desc="Hadiah ini mungkin sudah dihapus dari koleksi kalian." />
        <Link to="/gifts" className="btn btn-primary">← Kembali ke Gift Collection</Link>
      </div>
    );
  }

  const cat = catalogForGift(gift, giftCatalog);
  const category = categoryForGift(gift, giftCatalog);
  const modelType = modelTypeForGift(gift, giftCatalog);
  const emoji = emojiForGift(gift, giftCatalog);
  const isWearable = category === "wearable";

  const nameOf = (userId: string, fallback?: string) => members.find((m) => m.userId === userId)?.displayName || fallback || "Anggota";

  const applyGiftResponse = (res: { bootstrap?: typeof bootstrap; gift?: Gift }) => {
    if (res.bootstrap) applyBootstrapResponse({ bootstrap: res.bootstrap });
  };

  // ── Photos ────────────────────────────────────────────────────────────────
  const uploadPhoto = async (file: File | undefined | null) => {
    if (!file) return;
    setError(null);
    if (!file.type.startsWith("image/")) return setError("File harus berupa foto (JPG, PNG, WEBP, atau GIF).");
    if (file.size > LIMITS.uploadBytes) return setError(`Ukuran foto terlalu besar (maksimal ${Math.round(LIMITS.uploadBytes / 1024 / 1024)} MB).`);
    setBusy("upload");
    try {
      const res = await api.uploadGiftAsset(gift.id, file);
      applyGiftResponse(res);
      toast.success("Foto hadiah ditambahkan 📷");
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(null);
    }
  };

  const removePhoto = async (asset: GiftAsset) => {
    if (!window.confirm("Hapus foto ini dari hadiah?")) return;
    setError(null);
    setBusy("asset:" + asset.id);
    try {
      const res = await api.deleteGiftAsset(gift.id, asset.id);
      applyGiftResponse(res);
      toast.info("Foto dihapus dari hadiah.");
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(null);
    }
  };

  // ── Wearable ──────────────────────────────────────────────────────────────
  const toggleEquip = async () => {
    setError(null);
    setBusy("equip");
    try {
      const res = gift.equipment ? await api.unequipGift(gift.id) : await api.equipGift(gift.id);
      applyGiftResponse(res);
      toast.success(gift.equipment ? `${gift.name} dilepas dari karaktermu.` : `${gift.name} sekarang dipakai karaktermu! Lihat karaktermu di dunia 3D ✨`);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(null);
    }
  };

  // ── Placements ────────────────────────────────────────────────────────────
  const changeRoom = (room: RoomZone) => {
    setPlaceRoom(room);
    if (room === "memory_room") { setPlaceX("10.5"); setPlaceZ("2.4"); }
    else if (room === "garden") { setPlaceX("0"); setPlaceZ("7.4"); }
    else if (room === "living") { setPlaceX("0"); setPlaceZ("2.6"); }
    else if (room === "bedroom") { setPlaceX("-9"); setPlaceZ("-5.2"); }
    else if (room === "kitchen") { setPlaceX("10.5"); setPlaceZ("-5.0"); }
    else { setPlaceX("-10"); setPlaceZ("1.2"); }
  };

  const addPlacement = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    const x = Number(placeX);
    const z = Number(placeZ);
    if (!Number.isFinite(x) || !Number.isFinite(z)) return setError("Koordinat pajangan tidak valid.");
    setBusy("place");
    try {
      const res = await api.placeGift(gift.id, { room: placeRoom, x, z, rotation: Number(placeRotation) || 0 });
      applyGiftResponse(res);
      toast.success(`${gift.name} dipajang di ${ZONE_LABEL[res.placement.room] || res.placement.room}! 🖼️`);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(null);
    }
  };

  const removePlacement = async (placementId: string) => {
    const ok = window.confirm("Lepas pajangan ini dari dunia?\n\nHadiah, foto, kustomisasi, dan ceritanya TETAP tersimpan di koleksi.");
    if (!ok) return;
    setError(null);
    setBusy("rm:" + placementId);
    try {
      const res = await api.removeGiftPlacement(gift.id, placementId);
      applyGiftResponse(res);
      toast.success("Pajangan dilepas. Hadiah & fotonya tetap aman di koleksi 💝");
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(null);
    }
  };

  // ── Edit details ──────────────────────────────────────────────────────────
  const saveDetails = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!eName.trim()) return setError("Nama hadiah wajib diisi.");
    if (!eDate) return setError("Tanggal hadiah wajib diisi.");
    setBusy("edit");
    try {
      const res = await api.updateGift(gift.id, {
        name: eName.trim(),
        givenDate: eDate,
        giverId: eGiver,
        receiverId: eReceiver,
        message: eMessage.trim(),
        story: eStory.trim(),
      });
      applyGiftResponse(res);
      toast.success("Detail hadiah diperbarui ✨");
      setEditOpen(false);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(null);
    }
  };

  // ── Delete ────────────────────────────────────────────────────────────────
  const deleteGift = async () => {
    const ok = window.confirm(`Hapus hadiah "${gift.name}" dari koleksi?\n\nSemua foto, cerita, kustomisasi, dan pajangannya ikut terhapus. Tindakan ini tidak bisa dibatalkan.`);
    if (!ok) return;
    setError(null);
    setBusy("delete");
    try {
      const res = await api.deleteGift(gift.id);
      applyGiftResponse(res);
      toast.info(`Hadiah "${gift.name}" telah dihapus dari koleksi.`);
      navigate("/gifts");
    } catch (err) {
      setError(errorMessage(err));
      setBusy(null);
    }
  };

  const history = giftHistory.filter((h) => h.giftId === gift.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const c = gift.customization;

  return (
    <div>
      <PageHead
        eyebrow="Gift Detail"
        title={gift.name}
        desc={`${emoji} ${GIFT_CATEGORY_LABEL[category]} · model ${GIFT_MODEL_LABELS[modelType]} · ${cat.name}`}
        actions={
          <>
            <Link to="/gifts" className="btn btn-ghost btn-sm">← Koleksi</Link>
            <Link to={`/gifts/customize/${gift.id}`} className="btn btn-secondary btn-sm"><Wand2 size={15} /> Kustomisasi Model</Link>
          </>
        }
      />

      <div className="gift-detail-grid">
        {/* Left: 3D preview + photos */}
        <div className="col" style={{ gap: "0.8rem" }}>
          <div className="preview detail-preview">
            <ThreePreview content={previewContent} autoRotate hint="Seret untuk memutar hadiah 3D · scroll untuk zoom" />
            <div className="row" style={{ position: "absolute", left: 12, top: 12, gap: 6, flexWrap: "wrap", pointerEvents: "none" }}>
              <span className="badge badge-white">{isWearable ? "📿 Wearable" : "🧸 Display"}</span>
              <span className={`badge tiny rarity-${cat.rarity}`}>{rarityLabel(cat.rarity)}</span>
              {gift.equipment ? <span className="badge badge-mint">💎 Dipakai {nameOf(gift.equipment.userId)}</span> : null}
              {gift.placements.length > 0 ? <span className="badge badge-lav">🖼️ {gift.placements.length}× dipajang</span> : null}
            </div>
          </div>

          <div className="card card-pad">
            <div className="row-between mb-1">
              <span className="label" style={{ margin: 0 }}><Camera size={14} style={{ verticalAlign: "-2px" }} /> Foto Hadiah Nyata ({gift.assets.length})</span>
              <label className={`btn btn-soft btn-sm ${busy !== null ? "disabled" : ""}`} style={{ cursor: "pointer" }}>
                {busy === "upload" ? <LoaderCircle className="spin" size={15} /> : <Camera size={15} />} Unggah Foto
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif,image/heic,image/heif"
                  style={{ display: "none" }}
                  disabled={busy !== null}
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    e.currentTarget.value = "";
                    void uploadPhoto(f);
                  }}
                />
              </label>
            </div>
            {gift.assets.length === 0 ? (
              <div className="empty" style={{ padding: "1rem", borderRadius: 16 }}>
                <div className="small muted">Belum ada foto hadiah asli. Unggah fotonya agar kenangan fisiknya juga tersimpan di sini 📷</div>
              </div>
            ) : (
              <div className="asset-strip">
                {gift.assets.map((a) => (
                  <div key={a.id} className="asset-thumb">
                    <a href={a.url} target="_blank" rel="noreferrer" style={{ display: "block", height: "100%" }}>
                      <img src={a.url} alt={a.fileName} loading="lazy" />
                    </a>
                    <button className="asset-remove" disabled={busy !== null} onClick={() => void removePhoto(a)} aria-label="Hapus foto" title="Hapus foto">
                      <Trash2 size={13} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right: details & management */}
        <div className="col" style={{ gap: "0.8rem" }}>
          {gift.message ? (
            <div className="quote-box" style={{ fontSize: "1rem" }}>
              <div className="tiny muted strong mb-1" style={{ textTransform: "uppercase", letterSpacing: "0.08em" }}>Pesan untuk {nameOf(gift.receiverId, gift.receiverName)} 💌</div>
              “{gift.message}”
            </div>
          ) : null}

          <div className="card card-pad col" style={{ gap: "0.5rem" }}>
            <h3 style={{ margin: 0 }}>Tentang Hadiah Ini</h3>
            <div className="detail-rows">
              <div><span className="muted">Dari</span><strong>{nameOf(gift.giverId, gift.giverName)}</strong></div>
              <div><span className="muted">Untuk</span><strong>{nameOf(gift.receiverId, gift.receiverName)}</strong></div>
              <div><span className="muted"><CalendarDays size={13} style={{ verticalAlign: "-2px" }} /> Diberikan</span><strong>{formatDateId(gift.givenDate)}</strong></div>
              <div><span className="muted">Ditambahkan ke koleksi</span><strong>{formatDateTime(gift.createdAt)}</strong></div>
              <div><span className="muted">Kategori</span><strong>{GIFT_CATEGORY_LABEL[category]}{isWearable && cat.wearableSlot ? ` · slot ${WEARABLE_SLOT_LABEL[cat.wearableSlot]}` : ""}</strong></div>
              <div><span className="muted">Model 3D</span><strong>{GIFT_MODEL_LABELS[modelType]} ({cat.name})</strong></div>
            </div>
            {gift.story ? (
              <div>
                <div className="label mb-1" style={{ marginTop: 4 }}>Cerita di baliknya</div>
                <p className="small" style={{ margin: 0, whiteSpace: "pre-wrap" }}>{gift.story}</p>
              </div>
            ) : null}
          </div>

          <div className="card card-pad">
            <h3 style={{ marginTop: 0 }}>🎨 Kustomisasi Tersimpan</h3>
            <div className="detail-rows">
              <div><span className="muted">Warna utama</span><span className="row" style={{ gap: 6 }}><span className="swatch" style={{ background: c.color, width: 18, height: 18, cursor: "default" }} /> {c.color}</span></div>
              <div><span className="muted">Warna pita</span><span className="row" style={{ gap: 6 }}><span className="swatch" style={{ background: c.ribbonColor, width: 18, height: 18, cursor: "default" }} /> {c.ribbonColor}</span></div>
              <div><span className="muted">Aksesori</span><strong>{c.accessory || "-"}</strong></div>
              <div><span className="muted">Charm</span><strong>{c.charm || "Tanpa charm"}</strong></div>
              <div><span className="muted">Ukiran</span><strong>{c.engraving || "-"}</strong></div>
              <div><span className="muted">Ukuran</span><strong>{Math.round((c.scale ?? 1) * 100)}%</strong></div>
            </div>
            <Link to={`/gifts/customize/${gift.id}`} className="btn btn-secondary btn-sm btn-block mt-2"><Wand2 size={15} /> Ubah Kustomisasi</Link>
          </div>

          {/* Wearable panel */}
          {isWearable ? (
            <div className="card card-pad col" style={{ gap: "0.5rem", background: "linear-gradient(150deg,#f7f1ff,#fff8fb)" }}>
              <h3 style={{ margin: 0 }}>💎 Pakai sebagai Aksesori</h3>
              {gift.equipment ? (
                <div className="notice notice-mint small">
                  Sedang dipakai oleh <strong>{nameOf(gift.equipment.userId)}</strong> di slot <strong>{WEARABLE_SLOT_LABEL[gift.equipment.slot]}</strong>. Aksesori ini tampil di karakter 3D di dunia dan di Character Creator.
                </div>
              ) : (
                <div className="small muted">
                  Pakai hadiah ini di karakter 3D-mu (slot {cat.wearableSlot ? WEARABLE_SLOT_LABEL[cat.wearableSlot] : "-"}). Satu slot hanya bisa dipakai satu aksesori; memakai yang baru akan melepas yang lama.
                </div>
              )}
              <div className="row" style={{ gap: "0.45rem", flexWrap: "wrap" }}>
                {!gift.equipment || gift.equipment.userId === profile.id ? (
                  <button className={`btn ${gift.equipment ? "btn-secondary" : "btn-primary"}`} onClick={() => void toggleEquip()} disabled={busy !== null}>
                    {busy === "equip" ? <LoaderCircle className="spin" size={16} /> : <Sparkles size={16} />} {gift.equipment ? "Lepas dari Karakterku" : "Pakai di Karakterku"}
                  </button>
                ) : (
                  <div className="tiny muted">
                    Saat ini dipakai {nameOf(gift.equipment.userId)}. Minta dia melepasnya dulu, atau pilih hadiah wearable lain untukmu.
                  </div>
                )}
                <Link to="/character" className="btn btn-ghost btn-sm">Lihat di Character Creator</Link>
              </div>
            </div>
          ) : (
            /* Placement panel */
            <div className="card card-pad col" style={{ gap: "0.55rem" }}>
              <div className="row-between">
                <h3 style={{ margin: 0 }}>🖼️ Pajangan di Dunia ({gift.placements.length})</h3>
                <Link to="/gifts/display" className="btn btn-ghost btn-xs">Gift Display Room →</Link>
              </div>
              <div className="notice small">
                Memajang hadiah tidak mengubah kepemilikannya. Melepas pajangan hanya menghapus objek 3D-nya — hadiah, foto, dan cerita tetap tersimpan.
              </div>
              {gift.placements.length === 0 ? (
                <div className="tiny muted">Belum dipajang di dunia. Tambahkan pajangan di bawah — hadiah akan tampil di rumah kalian berdua sebagai objek 3D.</div>
              ) : (
                <div className="col" style={{ gap: "0.35rem" }}>
                  {gift.placements.map((pl) => (
                    <div key={pl.id} className="object-row">
                      <span className="object-ico" style={{ background: `${c.color}55` }}>{emoji}</span>
                      <div className="grow">
                        <div className="strong small">{pl.room === "memory_room" ? "Gift Display Room (Memory Room)" : ZONE_LABEL[pl.room] || pl.room}</div>
                        <div className="tiny muted"><MapPin size={11} style={{ verticalAlign: "-1px" }} /> X {pl.x.toFixed(1)} · Z {pl.z.toFixed(1)} · rotasi {Math.round((pl.rotation * 180) / Math.PI)}°</div>
                      </div>
                      <button className="btn btn-danger btn-xs" disabled={busy !== null} onClick={() => void removePlacement(pl.id)} title="Lepas pajangan tanpa menghapus hadiah">
                        {busy === "rm:" + pl.id ? <LoaderCircle className="spin" size={13} /> : <Undo2 size={13} />} Lepas Pajangan
                      </button>
                    </div>
                  ))}
                </div>
              )}
              <form onSubmit={addPlacement} className="col" style={{ gap: "0.45rem", borderTop: "1px solid var(--line)", paddingTop: "0.6rem" }}>
                <div className="label" style={{ margin: 0 }}>Tambah Pajangan Baru</div>
                <div className="form-grid">
                  <label className="field">
                    <span className="label">Ruangan</span>
                    <select className="select input-sm" value={placeRoom} onChange={(e) => changeRoom(e.target.value as RoomZone)}>
                      {PLACE_ROOMS.map((r) => (
                        <option key={r} value={r}>{ZONE_LABEL[r]}{r === "memory_room" ? " (Display Room)" : ""}</option>
                      ))}
                    </select>
                  </label>
                  <label className="field">
                    <span className="label">Posisi X</span>
                    <input className="input input-sm" type="number" step="0.5" value={placeX} onChange={(e) => setPlaceX(e.target.value)} required />
                  </label>
                  <label className="field">
                    <span className="label">Posisi Z</span>
                    <input className="input input-sm" type="number" step="0.5" value={placeZ} onChange={(e) => setPlaceZ(e.target.value)} required />
                  </label>
                  <label className="field">
                    <span className="label">Rotasi (radian)</span>
                    <input className="input input-sm" type="number" step="0.2" value={placeRotation} onChange={(e) => setPlaceRotation(e.target.value)} />
                  </label>
                </div>
                <button type="submit" className="btn btn-mint" disabled={busy !== null || gift.placements.length >= 8}>
                  {busy === "place" ? <LoaderCircle className="spin" size={16} /> : <MapPin size={16} />} Pajang di Dunia
                </button>
                {gift.placements.length >= 8 ? <div className="tiny muted">Maksimal 8 pajangan per hadiah.</div> : null}
              </form>
            </div>
          )}

          <ErrorNote message={error} />

          {/* Edit details / delete */}
          <div className="card card-pad col" style={{ gap: "0.55rem" }}>
            <div className="row-between">
              <h3 style={{ margin: 0 }}><Pencil size={16} style={{ verticalAlign: "-3px" }} /> Detail &amp; Informasi</h3>
              <button className="btn btn-secondary btn-sm" onClick={() => { loadEdit(gift); setEditOpen((v) => !v); }}>
                <Pencil size={14} /> {editOpen ? "Tutup Form" : "Edit Detail Hadiah"}
              </button>
            </div>
            {editOpen ? (
              <form onSubmit={saveDetails} className="col" style={{ gap: "0.5rem" }}>
                <label className="field">
                  <span className="label">Nama hadiah</span>
                  <input className="input" value={eName} maxLength={LIMITS.giftName.max} onChange={(e) => setEName(e.target.value)} required />
                </label>
                <div className="form-grid">
                  <label className="field">
                    <span className="label">Tanggal diberikan</span>
                    <input className="input" type="date" value={eDate} onChange={(e) => setEDate(e.target.value)} required />
                  </label>
                  <label className="field">
                    <span className="label">Dari</span>
                    <select className="select" value={eGiver} onChange={(e) => setEGiver(e.target.value)}>
                      {members.map((m) => <option key={m.userId} value={m.userId}>{m.displayName || "Anggota"}</option>)}
                    </select>
                  </label>
                  <label className="field">
                    <span className="label">Untuk</span>
                    <select className="select" value={eReceiver} onChange={(e) => setEReceiver(e.target.value)}>
                      {members.map((m) => <option key={m.userId} value={m.userId}>{m.displayName || "Anggota"}</option>)}
                    </select>
                  </label>
                </div>
                <label className="field">
                  <span className="label">Pesan manis</span>
                  <textarea className="textarea" rows={2} value={eMessage} maxLength={LIMITS.giftMessage.max} onChange={(e) => setEMessage(e.target.value)} />
                </label>
                <label className="field">
                  <span className="label">Cerita di balik hadiah</span>
                  <textarea className="textarea" rows={4} value={eStory} maxLength={LIMITS.giftStory.max} onChange={(e) => setEStory(e.target.value)} />
                </label>
                <div className="row" style={{ justifyContent: "flex-end" }}>
                  <button type="button" className="btn btn-ghost" onClick={() => setEditOpen(false)}>Batal</button>
                  <button type="submit" className="btn btn-primary" disabled={busy === "edit"}>
                    {busy === "edit" ? <LoaderCircle className="spin" size={16} /> : <Save size={16} />} Simpan Detail
                  </button>
                </div>
              </form>
            ) : (
              <div className="tiny muted">
                Perbarui nama, tanggal, pemberi/penerima, pesan, atau cerita kapan saja. Semua perubahan langsung terlihat oleh pasanganmu.
              </div>
            )}
            <div style={{ borderTop: "1px solid var(--line)", paddingTop: "0.6rem" }}>
              <button className="btn btn-danger btn-sm" onClick={() => void deleteGift()} disabled={busy !== null}>
                {busy === "delete" ? <LoaderCircle className="spin" size={15} /> : <Trash2 size={15} />} Hapus Hadiah dari Koleksi
              </button>
              <div className="tiny muted" style={{ marginTop: 4 }}>
                Hati-hati: menghapus hadiah juga menghapus foto, kustomisasi, dan semua pajangannya. Untuk sekadar melepas dari dunia, gunakan “Lepas Pajangan”.
              </div>
            </div>
          </div>

          {/* History */}
          <div className="card card-pad">
            <h3 style={{ marginTop: 0 }}><History size={16} style={{ verticalAlign: "-3px" }} /> Riwayat Hadiah ({history.length})</h3>
            {history.length === 0 ? (
              <div className="tiny muted">Belum ada riwayat.</div>
            ) : (
              <div className="col" style={{ gap: "0.35rem" }}>
                {history.map((h) => (
                  <div key={h.id} className="hist-row">
                    <span className="hist-dot"><Heart size={11} /></span>
                    <div className="grow">
                      <div className="small strong">{HISTORY_LABEL[h.action] || h.action}</div>
                      <div className="tiny muted">{h.details ? `${h.details} · ` : ""}{h.actorName || "Anggota"} · {formatDateTime(h.createdAt)}</div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
