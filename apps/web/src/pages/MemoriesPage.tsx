import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { CalendarDays, Heart, Image as ImageIcon, MapPin, Pencil, Plus, Sparkles, Trees } from "lucide-react";
import type { Memory, MemoryCategory } from "@little-us/types";
import { MEMORY_CATEGORIES, MEMORY_CATEGORY_MAP, formatDateId } from "@little-us/shared";
import { useAuthStore } from "../stores/authStore";
import { EmptyState, PageHead } from "../components/ui";
import { MemoryDetailModal, MemoryFormModal } from "../components/memories/MemoryDetail";

type Filter = "all" | MemoryCategory;

export function MemoriesPage() {
  const bootstrap = useAuthStore((s) => s.bootstrap)!;
  const memories = useMemo(
    () => [...bootstrap.memories].sort((a, b) => b.eventDate.localeCompare(a.eventDate)),
    [bootstrap.memories],
  );
  const [filter, setFilter] = useState<Filter>("all");
  const [openId, setOpenId] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Memory | null>(null);

  const counts = useMemo(() => {
    const map: Record<string, number> = {};
    for (const m of memories) map[m.category] = (map[m.category] || 0) + 1;
    return map;
  }, [memories]);

  const shown = filter === "all" ? memories : memories.filter((m) => m.category === filter);

  const openCreate = () => {
    setEditing(null);
    setFormOpen(true);
  };
  const openEdit = (m: Memory) => {
    setEditing(m);
    setFormOpen(true);
    setOpenId(null);
  };

  const totalAssets = memories.reduce((n, m) => n + m.assets.length, 0);

  return (
    <div>
      <PageHead
        eyebrow="Memories"
        title="Kenangan Kalian Berdua"
        desc="Simpan foto, video, voice note, surat, dan cerita momen spesial. Ubah kenangan menjadi objek 3D di Memory Garden atau Memory Room — kenangan aslinya selalu aman."
        actions={
          <>
            <Link to="/memories/gallery" className="btn btn-secondary btn-sm"><ImageIcon size={15} /> Gallery</Link>
            <Link to="/memories/timeline" className="btn btn-secondary btn-sm"><CalendarDays size={15} /> Timeline</Link>
            <Link to="/memories/garden" className="btn btn-secondary btn-sm"><Trees size={15} /> Memory Garden</Link>
            <Link to="/memories/room" className="btn btn-secondary btn-sm">🖼️ Memory Room</Link>
            <button className="btn btn-primary" onClick={openCreate}><Plus size={16} /> Tambah Kenangan</button>
          </>
        }
      />

      <div className="stat-grid mb-2">
        <div className="stat-card">
          <div className="stat-ico" style={{ background: "var(--pink)" }}>💗</div>
          <div className="stat-val">{memories.length}</div>
          <div className="stat-lbl">Total kenangan tersimpan</div>
        </div>
        <div className="stat-card">
          <div className="stat-ico" style={{ background: "var(--lav)" }}>📸</div>
          <div className="stat-val">{totalAssets}</div>
          <div className="stat-lbl">Foto, video &amp; voice note</div>
        </div>
        <div className="stat-card">
          <div className="stat-ico" style={{ background: "var(--mint)" }}>🌳</div>
          <div className="stat-val">{bootstrap.memoryObjects.filter((o) => o.zone === "garden").length}</div>
          <div className="stat-lbl">Objek 3D di Memory Garden</div>
        </div>
        <div className="stat-card">
          <div className="stat-ico" style={{ background: "var(--cream)" }}>🖼️</div>
          <div className="stat-val">{bootstrap.memoryObjects.filter((o) => o.zone === "memory_room").length}</div>
          <div className="stat-lbl">Objek 3D di Memory Room</div>
        </div>
      </div>

      <div className="tabs" style={{ flexWrap: "wrap" }}>
        <button className={`tab ${filter === "all" ? "tab-active" : ""}`} onClick={() => setFilter("all")}>
          Semua ({memories.length})
        </button>
        {MEMORY_CATEGORIES.map((c) => {
          const n = counts[c.value] || 0;
          if (n === 0) return null;
          return (
            <button key={c.value} className={`tab ${filter === c.value ? "tab-active" : ""}`} onClick={() => setFilter(c.value)}>
              {c.emoji} {c.label} ({n})
            </button>
          );
        })}
      </div>

      {memories.length === 0 ? (
        <EmptyState emoji="📖" title="Belum ada kenangan tersimpan">
          <p style={{ margin: "0 0 0.9rem" }}>Mulai dari momen kecil: kencan pertama, hari jadian, atau sekadar sore manis sambil minum cokelat panas.</p>
          <button className="btn btn-primary" onClick={openCreate}><Plus size={16} /> Simpan Kenangan Pertama</button>
        </EmptyState>
      ) : shown.length === 0 ? (
        <EmptyState emoji="🔎" title="Tidak ada kenangan di kategori ini">
          <p style={{ margin: 0 }}>Pilih kategori lain atau tambahkan kenangan baru.</p>
        </EmptyState>
      ) : (
        <div className="memory-grid">
          {shown.map((m) => {
            const cat = MEMORY_CATEGORY_MAP[m.category] || MEMORY_CATEGORIES[0];
            const cover = m.assets.find((a) => a.kind === "photo");
            const counts2 = { photo: 0, video: 0, audio: 0 };
            for (const a of m.assets) counts2[a.kind] += 1;
            const objCount = bootstrap.memoryObjects.filter((o) => o.memoryId === m.id).length;
            const reactTotal = m.reactions.length;
            return (
              <article key={m.id} className="memory-card">
                <button
                  className="memory-thumb"
                  style={!cover ? { background: `linear-gradient(140deg, ${cat.color}, #fff8fb)` } : undefined}
                  onClick={() => setOpenId(m.id)}
                  aria-label={`Buka kenangan ${m.title}`}
                >
                  {cover ? (
                    <img src={cover.url} alt={m.title} loading="lazy" />
                  ) : (
                    <span className="memory-emoji">{m.mood || cat.emoji}</span>
                  )}
                  <span className="badge memory-cat" style={{ background: cat.color }}>{cat.emoji} {cat.label}</span>
                  {objCount > 0 ? <span className="badge badge-white" style={{ position: "absolute", right: 10, top: 10 }}>🌳 {objCount} objek 3D</span> : null}
                </button>
                <div className="memory-body">
                  <div className="row-between" style={{ alignItems: "flex-start" }}>
                    <h3 className="memory-title">{m.title}</h3>
                    <button className="btn btn-ghost btn-icon btn-xs" title="Edit info kenangan" onClick={() => openEdit(m)}><Pencil size={14} /></button>
                  </div>
                  <div className="memory-meta">
                    <span><CalendarDays size={12} /> {formatDateId(m.eventDate)}</span>
                    {m.location ? <span><MapPin size={12} /> {m.location}</span> : null}
                  </div>
                  {m.description ? <p className="small muted memory-desc">{m.description}</p> : null}
                  <div className="memory-foot">
                    <div className="row" style={{ gap: "0.3rem", flexWrap: "wrap" }}>
                      {counts2.photo > 0 ? <span className="badge badge-white tiny">📷 {counts2.photo}</span> : null}
                      {counts2.video > 0 ? <span className="badge badge-white tiny">🎬 {counts2.video}</span> : null}
                      {counts2.audio > 0 ? <span className="badge badge-white tiny">🎙️ {counts2.audio}</span> : null}
                      {reactTotal > 0 ? <span className="badge badge-pink tiny" style={{ background: "var(--pink)" }}><Heart size={10} /> {reactTotal}</span> : null}
                    </div>
                    <button className="btn btn-soft btn-sm" onClick={() => setOpenId(m.id)}>Buka Kenangan</button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <div className="notice mt-2 small">
        <Sparkles size={14} style={{ verticalAlign: "-2px" }} /> Tips: buka sebuah kenangan lalu pilih “Jadikan Objek 3D” untuk menanam pohon kenangan, air mancur, atau bingkai foto. Kamu juga bisa menggeser posisinya langsung di <Link to="/world?focus=garden" className="link">Dunia 3D</Link>.
      </div>

      {openId ? <MemoryDetailModal memoryId={openId} onClose={() => setOpenId(null)} onEdit={openEdit} /> : null}
      <MemoryFormModal
        open={formOpen}
        memory={editing}
        onClose={() => setFormOpen(false)}
        onSaved={(m) => {
          setEditing(null);
          if (!editing) setOpenId(m.id);
        }}
      />
    </div>
  );
}
