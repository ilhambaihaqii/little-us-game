import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { LoaderCircle, RotateCcw, Save, Sparkles, Wand2 } from "lucide-react";
import { GIFT_CATEGORY_LABEL, RIBBON_COLORS, WEARABLE_SLOT_LABEL, defaultGiftCustomization } from "@little-us/shared";
import { useAuthStore, applyBootstrapResponse } from "../stores/authStore";
import { api, errorMessage } from "../services/api";
import { toast } from "../stores/toastStore";
import { ThreePreview } from "../components/ThreePreview";
import { giftPreviewContent } from "../game/previews";
import { EmptyState, ErrorNote, PageHead } from "../components/ui";
import { catalogForGift, categoryForGift, emojiForGift, giftPreviewFor } from "../components/gifts/giftUtils";

const CHARMS = ["Tanpa Charm", "Heart", "Star", "Moon", "Pearl", "Clover"];

export function GiftCustomizerPage() {
  const bootstrap = useAuthStore((s) => s.bootstrap)!;
  const { gifts, giftCatalog } = bootstrap;
  const { id } = useParams();
  const [search] = useSearchParams();
  const navigate = useNavigate();
  const catalogParam = search.get("catalog");
  const catalogSuggestion = catalogParam ? giftCatalog.find((c) => c.id === catalogParam) : null;

  const [selectedId, setSelectedId] = useState<string | null>(id || gifts[0]?.id || null);
  useEffect(() => {
    if (id) setSelectedId(id);
  }, [id]);
  useEffect(() => {
    if (!selectedId && gifts.length > 0) setSelectedId(gifts[0].id);
    if (selectedId && !gifts.some((g) => g.id === selectedId)) setSelectedId(gifts[0]?.id ?? null);
  }, [gifts, selectedId]);

  const gift = gifts.find((g) => g.id === selectedId) || null;
  const cat = gift ? catalogForGift(gift, giftCatalog) : null;

  const [color, setColor] = useState("#F8DCE8");
  const [accessory, setAccessory] = useState("Heart Ribbon");
  const [ribbonColor, setRibbonColor] = useState("#E98FAE");
  const [charm, setCharm] = useState("Heart");
  const [engraving, setEngraving] = useState("");
  const [scale, setScale] = useState(1);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dirty, setDirty] = useState(false);

  const loadFromGift = (g: typeof gift) => {
    if (!g) return;
    const c = g.customization;
    const d = defaultGiftCustomization(g.catalogId);
    setColor(c?.color || d.color);
    setAccessory(c?.accessory || d.accessory);
    setRibbonColor(c?.ribbonColor || d.ribbonColor);
    setCharm(c?.charm || "Heart");
    setEngraving(c?.engraving || "");
    setScale(c?.scale ?? 1);
    setDirty(false);
    setError(null);
  };

  useEffect(() => {
    loadFromGift(gift);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gift?.id]);

  const previewContent = useMemo(() => {
    if (gift) {
      const modelType = gift.modelType || cat?.modelType || "gift_box";
      return giftPreviewContent({ modelType, color, accessory, ribbonColor, charm: charm === "Tanpa Charm" ? null : charm, engraving: engraving || null, scale });
    }
    if (catalogSuggestion) {
      const d = defaultGiftCustomization(catalogSuggestion.id);
      return giftPreviewContent({ modelType: catalogSuggestion.modelType, ...d });
    }
    return null;
  }, [gift, cat, catalogSuggestion, color, accessory, ribbonColor, charm, engraving, scale]);

  const selectGift = (gid: string) => {
    if (dirty && !window.confirm("Ada perubahan yang belum disimpan. Yakin pindah hadiah?")) return;
    setSelectedId(gid);
    if (id) navigate(`/gifts/customize/${gid}`, { replace: true });
  };

  const save = async () => {
    if (!gift) return;
    setError(null);
    setBusy(true);
    try {
      const res = await api.customizeGift(gift.id, {
        color,
        accessory,
        ribbonColor,
        charm: charm === "Tanpa Charm" ? null : charm,
        engraving: engraving.trim() || null,
        scale,
      });
      applyBootstrapResponse(res);
      setDirty(false);
      toast.success(`Kustomisasi "${gift.name}" tersimpan! Model 3D di dunia & display ikut diperbarui ✨`);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const reset = () => {
    if (!gift) return;
    const d = defaultGiftCustomization(gift.catalogId);
    setColor(d.color);
    setAccessory(d.accessory);
    setRibbonColor(d.ribbonColor);
    setCharm(d.charm || "Heart");
    setEngraving(d.engraving || "");
    setScale(d.scale ?? 1);
    setDirty(true);
  };

  const mark = <T,>(setter: (v: T) => void) => (v: T) => {
    setter(v);
    setDirty(true);
  };

  if (gifts.length === 0) {
    return (
      <div>
        <PageHead eyebrow="Gift Customizer" title="Kustomisasi Hadiah" desc="Ubah warna, pita, aksesori, charm, ukiran, dan ukuran model 3D hadiah kalian." />
        {catalogSuggestion ? (
          <EmptyState emoji="🎨" title={`Belum ada hadiah dengan model ${catalogSuggestion.name}`}>
            <p style={{ margin: "0 0 0.9rem" }}>Tambahkan hadiah baru dengan model ini dulu, lalu warnanya bisa kamu atur di sini kapan saja.</p>
            <Link to={`/gifts/add?catalog=${catalogSuggestion.id}`} className="btn btn-primary"><Sparkles size={16} /> Buat Hadiah dengan Model Ini</Link>
          </EmptyState>
        ) : (
          <EmptyState emoji="🎁" title="Belum ada hadiah untuk dikustomisasi">
            <p style={{ margin: "0 0 0.9rem" }}>Tambahkan hadiah pertama kalian ke koleksi, lalu kembali ke sini untuk mengatur tampilan 3D-nya.</p>
            <div className="row" style={{ justifyContent: "center" }}>
              <Link to="/gifts/catalog" className="btn btn-lav">Lihat Katalog Model</Link>
              <Link to="/gifts/add" className="btn btn-primary"><Sparkles size={16} /> Tambah Hadiah Baru</Link>
            </div>
          </EmptyState>
        )}
      </div>
    );
  }

  return (
    <div>
      <PageHead
        eyebrow="Gift Customizer"
        title="Kustomisasi Model Hadiah"
        desc="Pilih hadiah di koleksi kalian, lalu ubah warna utama, warna pita, aksesori, charm, ukiran, dan ukurannya. Pratinjau 3D diperbarui langsung dan perubahan tersinkron ke dunia."
        actions={<Link to="/gifts" className="btn btn-ghost btn-sm">← Kembali ke Koleksi</Link>}
      />

      {catalogSuggestion ? (
        <div className="notice notice-pink small mb-2 row-between" style={{ flexWrap: "wrap", gap: "0.5rem" }}>
          <span>✨ Model <strong>{catalogSuggestion.name}</strong> dipilih dari katalog. Ingin membuat hadiah baru dengan model ini?</span>
          <Link to={`/gifts/add?catalog=${catalogSuggestion.id}`} className="btn btn-primary btn-xs"><Sparkles size={13} /> Buat Hadiah dengan Model Ini</Link>
        </div>
      ) : null}

      <div className="card card-pad mb-2">
        <div className="label mb-1">Pilih hadiah yang ingin dikustomisasi ({gifts.length})</div>
        <div className="chip-row">
          {gifts.map((g) => {
            const c = catalogForGift(g, giftCatalog);
            const active = g.id === selectedId;
            return (
              <button key={g.id} className={`chip gift-chip ${active ? "chip-active" : ""}`} onClick={() => selectGift(g.id)}>
                <span className="gift-chip-emoji" style={{ background: `${g.customization.color}55` }}>{emojiForGift(g, giftCatalog)}</span>
                <span>
                  <span className="strong small">{g.name}</span>
                  <span className="tiny muted" style={{ display: "block" }}>{c.name}</span>
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {gift && cat ? (
        <div className="creator-layout" style={{ gridTemplateColumns: "minmax(0, 1fr) minmax(0, 430px)" }}>
          <div className="col" style={{ gap: "0.8rem" }}>
            <div className="preview" style={{ height: 430, borderRadius: 26, position: "relative" }}>
              <ThreePreview content={previewContent} autoRotate hint="Seret untuk memutar model · scroll untuk zoom" />
              <div className="row" style={{ position: "absolute", left: 12, top: 12, gap: 6, flexWrap: "wrap", pointerEvents: "none" }}>
                <span className="badge badge-white">{categoryForGift(gift, giftCatalog) === "wearable" ? "📿 Wearable" : "🧸 Display"}</span>
                <span className="badge badge-lav tiny">{cat.name}</span>
                {dirty ? <span className="badge badge-cream tiny">● Belum disimpan</span> : <span className="badge badge-mint tiny">✓ Tersimpan</span>}
              </div>
            </div>
            <div className="card card-pad row-between" style={{ flexWrap: "wrap", gap: "0.5rem" }}>
              <div>
                <div className="strong">{gift.name}</div>
                <div className="tiny muted">
                  {GIFT_CATEGORY_LABEL[categoryForGift(gift, giftCatalog)]} · {cat.name}{cat.wearableSlot ? ` · slot ${WEARABLE_SLOT_LABEL[cat.wearableSlot]}` : ""}
                </div>
              </div>
              <div className="row" style={{ gap: "0.4rem", flexWrap: "wrap" }}>
                <Link to={`/gifts/${gift.id}`} className="btn btn-secondary btn-sm">Lihat Detail Hadiah</Link>
                <Link to={`/gifts/customize/${gift.id}`} className="btn btn-ghost btn-sm" onClick={(e) => { if (id === gift.id) e.preventDefault(); }}>Tautan Langsung</Link>
              </div>
            </div>
          </div>

          <div className="card card-pad col" style={{ gap: "0.8rem", alignSelf: "start" }}>
            <div className="row-between">
              <h3 style={{ margin: 0 }}><Wand2 size={17} style={{ verticalAlign: "-3px" }} /> Panel Kustomisasi</h3>
              <button type="button" className="btn btn-ghost btn-xs" onClick={reset}><RotateCcw size={13} /> Reset ke Default</button>
            </div>

            <div className="field">
              <span className="label">Warna utama · {color}</span>
              <div className="swatch-row">
                {cat.baseColors.map((c) => (
                  <button key={c} type="button" className={`swatch ${color.toLowerCase() === c.toLowerCase() ? "swatch-active" : ""}`} style={{ background: c }} onClick={() => mark(setColor)(c)} aria-label={`Warna ${c}`} title={c} />
                ))}
              </div>
            </div>

            <div className="field">
              <span className="label">Warna pita · {ribbonColor}</span>
              <div className="swatch-row">
                {RIBBON_COLORS.map((c) => (
                  <button key={c} type="button" className={`swatch ${ribbonColor.toLowerCase() === c.toLowerCase() ? "swatch-active" : ""}`} style={{ background: c }} onClick={() => mark(setRibbonColor)(c)} aria-label={`Warna pita ${c}`} title={c} />
                ))}
              </div>
            </div>

            <div className="form-grid">
              <label className="field">
                <span className="label">Aksesori</span>
                <select className="select" value={accessory} onChange={(e) => mark(setAccessory)(e.target.value)}>
                  {Array.from(new Set([accessory, ...cat.accessories])).map((a) => (
                    <option key={a} value={a}>{a}</option>
                  ))}
                </select>
              </label>
              <label className="field">
                <span className="label">Charm</span>
                <select className="select" value={charm} onChange={(e) => mark(setCharm)(e.target.value)}>
                  {Array.from(new Set([charm, ...CHARMS])).map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </label>
            </div>

            <label className="field">
              <span className="label">Ukiran / tulisan kecil ({engraving.length}/40)</span>
              <input className="input" placeholder="Misalnya: Selamanya 💗" value={engraving} maxLength={40} onChange={(e) => mark(setEngraving)(e.target.value)} />
            </label>

            <label className="field">
              <span className="label">Ukuran model · {Math.round(scale * 100)}%</span>
              <input type="range" min={0.75} max={1.35} step={0.05} value={scale} onChange={(e) => mark(setScale)(Number(e.target.value))} style={{ accentColor: "#e98fae" }} />
            </label>

            <ErrorNote message={error} />

            <button className="btn btn-primary btn-lg" onClick={() => void save()} disabled={busy || !dirty}>
              {busy ? <LoaderCircle className="spin" size={18} /> : <Save size={18} />} {dirty ? "Simpan Kustomisasi" : "Tersimpan"}
            </button>
            <div className="tiny muted">
              Kustomisasi tersimpan di hadiah (bukan di pajangan), jadi pajangan di dunia 3D, Gift Display Room, dan foto pratinjau akan memakai tampilan terbaru ini.
            </div>
          </div>
        </div>
      ) : (
        <EmptyState emoji="🎁" title="Pilih hadiah dulu">
          <p style={{ margin: 0 }}>Pilih salah satu hadiah di atas untuk mulai mengkustomisasi model 3D-nya.</p>
        </EmptyState>
      )}
    </div>
  );
}

export const giftPreviewHelper = giftPreviewFor;
