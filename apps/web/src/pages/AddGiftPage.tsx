import { useMemo, useState, type FormEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Heart, Info, LoaderCircle, RotateCcw, Sparkles, Store } from "lucide-react";
import type { GiftCatalogItem } from "@little-us/types";
import {
  GIFT_CATALOG_SEED,
  GIFT_CATEGORY_LABEL,
  GIFT_MODEL_LABELS,
  LIMITS,
  RIBBON_COLORS,
  WEARABLE_SLOT_LABEL,
  defaultGiftCustomization,
  todayIso,
} from "@little-us/shared";
import { useAuthStore, applyBootstrapResponse } from "../stores/authStore";
import { api, errorMessage } from "../services/api";
import { toast } from "../stores/toastStore";
import { ThreePreview } from "../components/ThreePreview";
import { giftPreviewContent } from "../game/previews";
import { ErrorNote, PageHead } from "../components/ui";

const CHARMS = ["Tanpa Charm", "Heart", "Star", "Moon", "Pearl", "Clover"];
const ENGRAVING_SUGGESTIONS = ["Selamanya", "Untukmu 💗", "Our First", "Forever & Always", "I Love You"];

export function AddGiftPage() {
  const bootstrap = useAuthStore((s) => s.bootstrap)!;
  const token = useAuthStore((s) => s.token);
  const navigate = useNavigate();
  const [search] = useSearchParams();
  const catalog = bootstrap.giftCatalog.length ? bootstrap.giftCatalog : GIFT_CATALOG_SEED;
  const { profile, members } = bootstrap;
  const partner = members.find((m) => m.userId !== profile.id);

  const paramId = search.get("catalog");
  const initialCat = catalog.find((c) => c.id === paramId) || catalog.find((c) => c.id === "teddy") || catalog[0];
  const [catalogId, setCatalogId] = useState<string>(initialCat.id);
  const cat: GiftCatalogItem = catalog.find((c) => c.id === catalogId) || initialCat;

  const defaults = useMemo(() => defaultGiftCustomization(cat.id), [cat.id]);
  const [name, setName] = useState("");
  const [givenDate, setGivenDate] = useState(todayIso());
  const [giverId, setGiverId] = useState(profile.id);
  const [receiverId, setReceiverId] = useState(partner?.userId ?? profile.id);
  const [message, setMessage] = useState("");
  const [story, setStory] = useState("");

  const [color, setColor] = useState(defaults.color);
  const [accessory, setAccessory] = useState(defaults.accessory);
  const [ribbonColor, setRibbonColor] = useState(defaults.ribbonColor);
  const [charm, setCharm] = useState(defaults.charm || "Heart");
  const [engraving, setEngraving] = useState(defaults.engraving || "");
  const [scale, setScale] = useState(defaults.scale ?? 1);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const changeCatalog = (id: string) => {
    const next = catalog.find((c) => c.id === id);
    if (!next) return;
    setCatalogId(id);
    const d = defaultGiftCustomization(id);
    setColor(d.color);
    setAccessory(d.accessory);
    setRibbonColor(d.ribbonColor);
    setCharm(d.charm || "Heart");
    setEngraving(d.engraving || "");
    setScale(d.scale ?? 1);
  };

  const resetCustomization = () => {
    const d = defaultGiftCustomization(cat.id);
    setColor(d.color);
    setAccessory(d.accessory);
    setRibbonColor(d.ribbonColor);
    setCharm(d.charm || "Heart");
    setEngraving(d.engraving || "");
    setScale(d.scale ?? 1);
  };

  const previewContent = useMemo(
    () =>
      giftPreviewContent({
        modelType: cat.modelType,
        color,
        accessory,
        ribbonColor,
        charm: charm === "Tanpa Charm" ? null : charm,
        engraving: engraving || null,
        scale,
      }),
    [cat.modelType, color, accessory, ribbonColor, charm, engraving, scale],
  );

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    const n = name.trim();
    if (!n) return setError("Beri nama untuk hadiah ini dulu ya (misalnya: Our First Teddy Bear).");
    if (!givenDate) return setError("Tanggal hadiah wajib diisi.");
    setBusy(true);
    try {
      const res = await api.createGift({
        catalogId: cat.id,
        name: n,
        givenDate,
        giverId,
        receiverId,
        message: message.trim(),
        story: story.trim(),
        customization: {
          color,
          accessory,
          ribbonColor,
          charm: charm === "Tanpa Charm" ? null : charm,
          engraving: engraving.trim() || null,
          scale,
        },
      });
      applyBootstrapResponse(res);
      toast.success("Hadiah baru ditambahkan ke koleksi! Langsung terlihat oleh pasanganmu 💝 Sekarang tambahkan fotonya.");
      navigate(`/gifts/${res.gift.id}`);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const isWearable = cat.category === "wearable";

  return (
    <div>
      <PageHead
        eyebrow="Add New Gift"
        title="Tambah Hadiah Baru"
        desc="Catat hadiah nyata yang kalian berikan. Tidak perlu persetujuan pasangan — begitu disimpan, hadiah langsung muncul di koleksi kalian berdua."
        actions={
          <>
            <Link to="/gifts/catalog" className="btn btn-secondary btn-sm"><Store size={15} /> Ganti Model di Katalog</Link>
            <Link to="/gifts" className="btn btn-ghost btn-sm">Kembali ke Koleksi</Link>
          </>
        }
      />

      <form onSubmit={submit} className="creator-layout" style={{ gridTemplateColumns: "minmax(0, 400px) minmax(0, 1fr)" }}>
        {/* Preview & customization */}
        <div className="col" style={{ gap: "0.8rem" }}>
          <div className="preview" style={{ height: 330, borderRadius: 26, position: "sticky", top: "1rem" }}>
            <ThreePreview content={previewContent} autoRotate hint="Seret untuk memutar · scroll untuk zoom" />
            <div className="row" style={{ position: "absolute", left: 12, top: 12, gap: 6, flexWrap: "wrap", pointerEvents: "none" }}>
              <span className="badge badge-white">{isWearable ? "📿 Wearable" : "🧸 Display"}</span>
              <span className="badge badge-lav tiny">{GIFT_MODEL_LABELS[cat.modelType]}</span>
            </div>
          </div>

          <div className="card card-pad col" style={{ gap: "0.65rem" }}>
            <div className="row-between">
              <span className="label" style={{ margin: 0 }}>🎨 Kustomisasi Model 3D</span>
              <button type="button" className="btn btn-ghost btn-xs" onClick={resetCustomization}><RotateCcw size={13} /> Reset</button>
            </div>

            <div className="field">
              <span className="label">Warna utama</span>
              <div className="swatch-row">
                {cat.baseColors.map((c) => (
                  <button key={c} type="button" className={`swatch ${color.toLowerCase() === c.toLowerCase() ? "swatch-active" : ""}`} style={{ background: c }} onClick={() => setColor(c)} aria-label={`Warna ${c}`} title={c} />
                ))}
              </div>
            </div>

            <div className="field">
              <span className="label">Warna pita</span>
              <div className="swatch-row">
                {RIBBON_COLORS.map((c) => (
                  <button key={c} type="button" className={`swatch ${ribbonColor.toLowerCase() === c.toLowerCase() ? "swatch-active" : ""}`} style={{ background: c }} onClick={() => setRibbonColor(c)} aria-label={`Warna pita ${c}`} title={c} />
                ))}
              </div>
            </div>

            <label className="field">
              <span className="label">Aksesori</span>
              <select className="select" value={accessory} onChange={(e) => setAccessory(e.target.value)}>
                {cat.accessories.map((a) => (
                  <option key={a} value={a}>{a}</option>
                ))}
              </select>
            </label>

            <label className="field">
              <span className="label">Charm</span>
              <select className="select" value={charm} onChange={(e) => setCharm(e.target.value)}>
                {CHARMS.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </label>

            <label className="field">
              <span className="label">Ukiran / tulisan kecil ({engraving.length}/40)</span>
              <input className="input" placeholder="Misalnya: Selamanya 💗" value={engraving} maxLength={40} onChange={(e) => setEngraving(e.target.value)} />
              <div className="row" style={{ gap: "0.3rem", flexWrap: "wrap", marginTop: 4 }}>
                {ENGRAVING_SUGGESTIONS.map((s) => (
                  <button key={s} type="button" className="chip tiny" onClick={() => setEngraving(s)}>{s}</button>
                ))}
              </div>
            </label>

            <label className="field">
              <span className="label">Ukuran model · {Math.round(scale * 100)}%</span>
              <input type="range" min={0.75} max={1.35} step={0.05} value={scale} onChange={(e) => setScale(Number(e.target.value))} style={{ accentColor: "#e98fae" }} />
            </label>
          </div>
        </div>

        {/* Details */}
        <div className="col" style={{ gap: "0.8rem" }}>
          <div className="card card-pad col">
            <h3 style={{ margin: 0 }}>1. Pilih Model Hadiah</h3>
            <p className="muted small" style={{ margin: 0 }}>Model 3D hadiah — bisa diganti kapan saja di sini atau lewat <Link to="/gifts/catalog" className="link">Gift Catalog</Link>.</p>
            <div className="form-grid">
              <label className="field" style={{ gridColumn: "1 / -1" }}>
                <span className="label">Model</span>
                <select className="select" value={catalogId} onChange={(e) => changeCatalog(e.target.value)}>
                  {catalog.map((c) => (
                    <option key={c.id} value={c.id}>
                      {GIFT_CATEGORY_LABEL[c.category]} · {c.name}{c.wearableSlot ? ` (slot ${WEARABLE_SLOT_LABEL[c.wearableSlot]})` : ""}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <div className="tiny muted">{cat.description}</div>
            {isWearable ? (
              <div className="notice notice-pink small">
                💎 Hadiah wearable bisa langsung dipakai karaktermu dari halaman detail setelah disimpan (slot: {cat.wearableSlot ? WEARABLE_SLOT_LABEL[cat.wearableSlot] : "-"}). Wearable tidak dipajang di ruangan.
              </div>
            ) : (
              <div className="notice small">
                🖼️ Hadiah display bisa dipajang di dunia 3D dari halaman detail atau Gift Display Room.
              </div>
            )}
          </div>

          <div className="card card-pad col">
            <h3 style={{ margin: 0 }}>2. Detail Hadiah</h3>
            <label className="field">
              <span className="label">Nama hadiah</span>
              <input className="input" placeholder="Misalnya: Our First Teddy Bear" value={name} maxLength={LIMITS.giftName.max} onChange={(e) => setName(e.target.value)} required />
            </label>
            <div className="form-grid">
              <label className="field">
                <span className="label">Tanggal diberikan</span>
                <input className="input" type="date" value={givenDate} onChange={(e) => setGivenDate(e.target.value)} required />
              </label>
              <label className="field">
                <span className="label">Dari</span>
                <select className="select" value={giverId} onChange={(e) => setGiverId(e.target.value)}>
                  {members.map((m) => (
                    <option key={m.userId} value={m.userId}>{m.displayName || "Anggota"}{m.userId === profile.id ? " (Kamu)" : ""}</option>
                  ))}
                </select>
              </label>
              <label className="field">
                <span className="label">Untuk</span>
                <select className="select" value={receiverId} onChange={(e) => setReceiverId(e.target.value)}>
                  {members.map((m) => (
                    <option key={m.userId} value={m.userId}>{m.displayName || "Anggota"}{m.userId === profile.id ? " (Kamu)" : ""}</option>
                  ))}
                </select>
              </label>
            </div>
            {!partner ? (
              <div className="notice small">
                <Info size={13} style={{ verticalAlign: "-2px" }} /> Pasanganmu belum bergabung. Kamu tetap bisa menyimpan hadiah ini; nanti penerima bisa diubah setelah pasangan bergabung.
              </div>
            ) : null}
            <label className="field">
              <span className="label">Pesan manis untuk penerima</span>
              <textarea className="textarea" rows={2} placeholder="Misalnya: Untuk seseorang yang bikin hariku selalu hangat 💗" value={message} maxLength={LIMITS.giftMessage.max} onChange={(e) => setMessage(e.target.value)} />
            </label>
            <label className="field">
              <span className="label">Cerita di balik hadiah</span>
              <textarea className="textarea" rows={4} placeholder="Kapan memberikannya? Kenapa memilih hadiah ini? Bagaimana reaksi pasanganmu saat menerimanya?" value={story} maxLength={LIMITS.giftStory.max} onChange={(e) => setStory(e.target.value)} />
            </label>
          </div>

          <ErrorNote message={error} />

          <div className="card card-pad row-between" style={{ flexWrap: "wrap", gap: "0.6rem" }}>
            <div className="small muted">
              <Heart size={14} style={{ verticalAlign: "-2px" }} /> Setelah disimpan, kamu bisa mengunggah foto hadiah asli & mengatur pajangannya.
            </div>
            <div className="row" style={{ gap: "0.45rem" }}>
              <Link to="/gifts" className="btn btn-ghost">Batal</Link>
              <button type="submit" className="btn btn-primary btn-lg" disabled={busy}>
                {busy ? <LoaderCircle className="spin" size={18} /> : <Sparkles size={18} />} Simpan ke Koleksi Kami
              </button>
            </div>
          </div>
        </div>
      </form>
    </div>
  );
}
