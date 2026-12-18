import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Eye, Plus, Sparkles } from "lucide-react";
import type { GiftCatalogItem } from "@little-us/types";
import { GIFT_CATEGORY_LABEL, GIFT_CATALOG_SEED, WEARABLE_SLOT_LABEL } from "@little-us/shared";
import { useAuthStore } from "../stores/authStore";
import { PageHead } from "../components/ui";
import { Modal } from "../components/Modal";
import { ThreePreview } from "../components/ThreePreview";
import { giftPreviewContent } from "../game/previews";
import { emojiForModel, rarityLabel } from "../components/gifts/giftUtils";

type CatFilter = "all" | "wearable" | "display";

export function GiftCatalogPage() {
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const catalog = bootstrap?.giftCatalog?.length ? bootstrap.giftCatalog : GIFT_CATALOG_SEED;
  const [filter, setFilter] = useState<CatFilter>("all");
  const [preview, setPreview] = useState<GiftCatalogItem | null>(null);
  const navigate = useNavigate();

  const shown = catalog.filter((c) => filter === "all" || c.category === filter);
  const wearables = catalog.filter((c) => c.category === "wearable").length;
  const displays = catalog.filter((c) => c.category === "display").length;

  const previewContent = useMemo(() => {
    if (!preview) return null;
    return giftPreviewContent({
      modelType: preview.modelType,
      color: preview.defaultColor,
      accessory: preview.defaultAccessory,
      ribbonColor: "#E98FAE",
      charm: "Heart",
      engraving: "",
      scale: 1,
    });
  }, [preview]);

  return (
    <div>
      <PageHead
        eyebrow="Gift Catalog"
        title="Katalog Model Hadiah 3D"
        desc="Pilih dari 14 model hadiah 3D: boneka, buket, kotak musik, surat, hingga wearable seperti kalung, gelang, cincin, jam tangan, jepit rambut, dan gantungan kunci. Setiap model bisa dikustomisasi warna, pita, aksesori, ukiran, dan ukurannya."
        actions={
          <>
            <Link to="/gifts" className="btn btn-secondary btn-sm">🎁 Gift Collection</Link>
            <Link to="/gifts/add" className="btn btn-primary btn-sm"><Plus size={15} /> Tambah Hadiah Baru</Link>
          </>
        }
      />

      <div className="tabs">
        <button className={`tab ${filter === "all" ? "tab-active" : ""}`} onClick={() => setFilter("all")}>Semua Model ({catalog.length})</button>
        <button className={`tab ${filter === "display" ? "tab-active" : ""}`} onClick={() => setFilter("display")}>🧸 Display ({displays})</button>
        <button className={`tab ${filter === "wearable" ? "tab-active" : ""}`} onClick={() => setFilter("wearable")}>📿 Wearable ({wearables})</button>
      </div>

      <div className="catalog-grid-lg">
        {shown.map((item) => {
          const emoji = emojiForModel(item.modelType);
          const isWearable = item.category === "wearable";
          return (
            <article key={item.id} className="catalog-card">
              <div className="catalog-ico" style={{ background: `linear-gradient(145deg, ${item.defaultColor}bb, ${item.baseColors[1] || "#fff0d5"}99, #fff8fb)` }}>
                <span>{emoji}</span>
                <span className="badge badge-white tiny" style={{ position: "absolute", left: 10, top: 10 }}>{isWearable ? "📿 Wearable" : "🧸 Display"}</span>
                <span className={`badge tiny rarity-${item.rarity}`} style={{ position: "absolute", right: 10, top: 10 }}>{rarityLabel(item.rarity)}</span>
              </div>
              <div className="card-pad col" style={{ gap: "0.45rem", flex: 1 }}>
                <div>
                  <div className="strong" style={{ fontSize: "1.05rem" }}>{item.name}</div>
                  <div className="tiny muted">
                    {item.modelType.replace(/_/g, " ")} · {GIFT_CATEGORY_LABEL[item.category]}{item.wearableSlot ? ` · slot ${WEARABLE_SLOT_LABEL[item.wearableSlot]}` : ""}
                  </div>
                </div>
                <p className="small muted" style={{ margin: 0, flex: 1 }}>{item.description}</p>
                <div>
                  <div className="tiny muted strong mb-1">Warna dasar</div>
                  <div className="swatch-row">
                    {item.baseColors.map((c) => (
                      <span key={c} className="swatch" style={{ background: c, width: 22, height: 22, cursor: "default" }} title={c} />
                    ))}
                  </div>
                </div>
                <div className="row" style={{ gap: "0.35rem", flexWrap: "wrap" }}>
                  <button className="btn btn-secondary btn-xs" onClick={() => setPreview(item)}><Eye size={13} /> Lihat 3D</button>
                  <button className="btn btn-primary btn-xs grow" onClick={() => navigate(`/gifts/add?catalog=${item.id}`)}><Sparkles size={13} /> Buat Hadiah dengan Model Ini</button>
                </div>
              </div>
            </article>
          );
        })}
      </div>

      <div className="notice mt-2 small">
        💡 Model <strong>Wearable</strong> (kalung, gelang, cincin, jam tangan, jepit rambut, gantungan kunci) bisa dipakai langsung oleh karakter di dunia 3D dan muncul di preview Character Creator. Model <strong>Display</strong> bisa dipajang di rumah, Memory Room (Gift Display Room), atau taman.
      </div>

      <Modal open={preview !== null} onClose={() => setPreview(null)} title={preview ? `${emojiForModel(preview.modelType)} ${preview.name}` : "Pratinjau"}>
        {preview ? (
          <div className="col">
            <div className="preview" style={{ height: 320 }}>
              <ThreePreview content={previewContent} autoRotate hint="Seret untuk memutar model 3D" />
            </div>
            <p className="small muted" style={{ margin: 0 }}>{preview.description}</p>
            <div className="row" style={{ justifyContent: "flex-end", gap: "0.4rem" }}>
              <button className="btn btn-ghost" onClick={() => setPreview(null)}>Tutup</button>
              <button className="btn btn-primary" onClick={() => { const id = preview.id; setPreview(null); navigate(`/gifts/add?catalog=${id}`); }}>
                <Sparkles size={15} /> Buat Hadiah dengan Model Ini
              </button>
            </div>
          </div>
        ) : null}
      </Modal>
    </div>
  );
}
