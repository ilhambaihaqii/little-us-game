import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { CalendarDays, ExternalLink } from "lucide-react";
import type { Memory, MemoryAsset, MemoryAssetKind, MemoryCategory } from "@little-us/types";
import { MEMORY_CATEGORIES, MEMORY_CATEGORY_MAP, formatDateId } from "@little-us/shared";
import { useAuthStore } from "../stores/authStore";
import { EmptyState, PageHead } from "../components/ui";
import { Modal } from "../components/Modal";
import { MemoryDetailModal } from "../components/memories/MemoryDetail";

interface GalleryItem {
  asset: MemoryAsset;
  memory: Memory;
}

type KindFilter = "all" | MemoryAssetKind;
type CatFilter = "all" | MemoryCategory;

export function MemoryGalleryPage() {
  const bootstrap = useAuthStore((s) => s.bootstrap)!;
  const [kind, setKind] = useState<KindFilter>("all");
  const [cat, setCat] = useState<CatFilter>("all");
  const [lightbox, setLightbox] = useState<GalleryItem | null>(null);
  const [openMemoryId, setOpenMemoryId] = useState<string | null>(null);

  const items = useMemo<GalleryItem[]>(() => {
    const list: GalleryItem[] = [];
    const sorted = [...bootstrap.memories].sort((a, b) => b.eventDate.localeCompare(a.eventDate));
    for (const memory of sorted) {
      for (const asset of memory.assets) list.push({ asset, memory });
    }
    return list;
  }, [bootstrap.memories]);

  const counts = useMemo(() => {
    const c = { photo: 0, video: 0, audio: 0 };
    for (const it of items) c[it.asset.kind] += 1;
    return c;
  }, [items]);

  const shown = items.filter((it) => (kind === "all" || it.asset.kind === kind) && (cat === "all" || it.memory.category === cat));

  return (
    <div>
      <PageHead
        eyebrow="Memory Gallery"
        title="Galeri Kenangan"
        desc="Semua foto, video, dan voice note dari kenangan kalian dalam satu tempat. Klik media untuk melihatnya lebih besar dan membuka kenangan asalnya."
        actions={
          <>
            <Link to="/memories" className="btn btn-secondary btn-sm">📖 Semua Kenangan</Link>
            <Link to="/memories/timeline" className="btn btn-secondary btn-sm"><CalendarDays size={15} /> Timeline</Link>
          </>
        }
      />

      <div className="row-between mb-2" style={{ flexWrap: "wrap", gap: "0.6rem" }}>
        <div className="tabs" style={{ marginBottom: 0 }}>
          <button className={`tab ${kind === "all" ? "tab-active" : ""}`} onClick={() => setKind("all")}>Semua ({items.length})</button>
          <button className={`tab ${kind === "photo" ? "tab-active" : ""}`} onClick={() => setKind("photo")}>📷 Foto ({counts.photo})</button>
          <button className={`tab ${kind === "video" ? "tab-active" : ""}`} onClick={() => setKind("video")}>🎬 Video ({counts.video})</button>
          <button className={`tab ${kind === "audio" ? "tab-active" : ""}`} onClick={() => setKind("audio")}>🎙️ Voice Note ({counts.audio})</button>
        </div>
        <select className="select input-sm" style={{ width: "auto" }} value={cat} onChange={(e) => setCat(e.target.value as CatFilter)} aria-label="Filter kategori">
          <option value="all">Semua kategori</option>
          {MEMORY_CATEGORIES.map((c) => (
            <option key={c.value} value={c.value}>{c.emoji} {c.label}</option>
          ))}
        </select>
      </div>

      {items.length === 0 ? (
        <EmptyState emoji="🖼️" title="Galeri masih kosong">
          <p style={{ margin: "0 0 0.9rem" }}>Tambahkan foto, video, atau voice note ke kenangan kalian agar muncul di galeri ini.</p>
          <Link to="/memories" className="btn btn-primary">Buka Memories</Link>
        </EmptyState>
      ) : shown.length === 0 ? (
        <EmptyState emoji="🔎" title="Tidak ada media untuk filter ini">
          <p style={{ margin: 0 }}>Coba pilih jenis media atau kategori lain.</p>
        </EmptyState>
      ) : (
        <div className="gallery-grid">
          {shown.map((it) => {
            const c = MEMORY_CATEGORY_MAP[it.memory.category] || MEMORY_CATEGORIES[0];
            return (
              <button key={it.asset.id} className="gallery-item" onClick={() => setLightbox(it)} aria-label={`Lihat ${it.asset.fileName}`}>
                {it.asset.kind === "photo" ? (
                  <img src={it.asset.url} alt={it.asset.fileName} loading="lazy" />
                ) : it.asset.kind === "video" ? (
                  <div className="gallery-placeholder video">
                    <span>🎬</span>
                    <video src={`${it.asset.url}#t=0.1`} muted preload="metadata" playsInline />
                  </div>
                ) : (
                  <div className="gallery-placeholder audio">
                    <span>🎙️</span>
                    <div className="tiny strong">{it.asset.durationSeconds ? `${Math.round(it.asset.durationSeconds)} detik` : "Voice Note"}</div>
                    <div className="tiny faint">Klik untuk memutar</div>
                  </div>
                )}
                <div className="gallery-overlay">
                  <span className="badge" style={{ background: c.color }}>{c.emoji} {it.memory.title}</span>
                  <span className="tiny" style={{ color: "#fff", fontWeight: 700 }}>{formatDateId(it.memory.eventDate)}</span>
                </div>
                <span className="badge badge-white tiny gallery-kind">{it.asset.kind === "photo" ? "📷" : it.asset.kind === "video" ? "🎬" : "🎙️"}</span>
              </button>
            );
          })}
        </div>
      )}

      {/* Lightbox */}
      <Modal open={lightbox !== null} onClose={() => setLightbox(null)} wide title={lightbox ? lightbox.memory.title : undefined}>
        {lightbox ? (
          <div className="col">
            <div className="lightbox-media">
              {lightbox.asset.kind === "photo" ? (
                <img src={lightbox.asset.url} alt={lightbox.asset.fileName} />
              ) : lightbox.asset.kind === "video" ? (
                <video src={lightbox.asset.url} controls autoPlay playsInline style={{ width: "100%", maxHeight: "62vh", borderRadius: 16, background: "#201826" }} />
              ) : (
                <div className="audio-box" style={{ minHeight: 180, borderRadius: 18 }}>
                  <div style={{ fontSize: "3rem" }}>🎙️</div>
                  <div className="strong">{lightbox.asset.fileName}</div>
                  <audio src={lightbox.asset.url} controls autoPlay style={{ width: "min(420px, 90%)" }} />
                </div>
              )}
            </div>
            <div className="row-between" style={{ flexWrap: "wrap", gap: "0.5rem" }}>
              <div className="small muted">
                {(() => {
                  const c = MEMORY_CATEGORY_MAP[lightbox.memory.category] || MEMORY_CATEGORIES[0];
                  return <>{c.emoji} {c.label} · {formatDateId(lightbox.memory.eventDate)}{lightbox.memory.location ? ` · ${lightbox.memory.location}` : ""}</>;
                })()}
              </div>
              <div className="row" style={{ gap: "0.4rem", flexWrap: "wrap" }}>
                <a href={lightbox.asset.url} target="_blank" rel="noreferrer" className="btn btn-ghost btn-sm"><ExternalLink size={14} /> Buka di tab baru</a>
                <button className="btn btn-primary btn-sm" onClick={() => { setOpenMemoryId(lightbox.memory.id); setLightbox(null); }}>
                  Buka Kenangan Asal
                </button>
              </div>
            </div>
          </div>
        ) : null}
      </Modal>

      {openMemoryId ? <MemoryDetailModal memoryId={openMemoryId} onClose={() => setOpenMemoryId(null)} /> : null}
    </div>
  );
}
