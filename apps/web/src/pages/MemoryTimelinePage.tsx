import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { CalendarDays, MapPin } from "lucide-react";
import type { MemoryCategory } from "@little-us/types";
import { MEMORY_CATEGORIES, MEMORY_CATEGORY_MAP, formatDateId } from "@little-us/shared";
import { useAuthStore } from "../stores/authStore";
import { EmptyState, PageHead } from "../components/ui";
import { MemoryDetailModal } from "../components/memories/MemoryDetail";

const MONTHS_ID = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];

export function MemoryTimelinePage() {
  const bootstrap = useAuthStore((s) => s.bootstrap)!;
  const [cat, setCat] = useState<"all" | MemoryCategory>("all");
  const [openId, setOpenId] = useState<string | null>(null);

  const groups = useMemo(() => {
    const sorted = [...bootstrap.memories]
      .filter((m) => cat === "all" || m.category === cat)
      .sort((a, b) => b.eventDate.localeCompare(a.eventDate));
    const map = new Map<string, { key: string; label: string; memories: typeof sorted }>();
    for (const m of sorted) {
      const year = m.eventDate.slice(0, 4);
      const month = parseInt(m.eventDate.slice(5, 7), 10) || 1;
      const key = `${year}-${String(month).padStart(2, "0")}`;
      if (!map.has(key)) map.set(key, { key, label: `${MONTHS_ID[month - 1]} ${year}`, memories: [] });
      map.get(key)!.memories.push(m);
    }
    return [...map.values()];
  }, [bootstrap.memories, cat]);

  const total = bootstrap.memories.length;

  return (
    <div>
      <PageHead
        eyebrow="Memory Timeline"
        title="Garis Waktu Cerita Kalian"
        desc="Setiap kenangan tersusun rapi dari yang terbaru hingga yang paling awal — seperti bab-bab dalam buku cerita kalian berdua."
        actions={
          <>
            <Link to="/memories" className="btn btn-secondary btn-sm">📖 Semua Kenangan</Link>
            <Link to="/memories/gallery" className="btn btn-secondary btn-sm">🖼️ Gallery</Link>
          </>
        }
      />

      <div className="tabs" style={{ flexWrap: "wrap" }}>
        <button className={`tab ${cat === "all" ? "tab-active" : ""}`} onClick={() => setCat("all")}>Semua ({total})</button>
        {MEMORY_CATEGORIES.map((c) => (
          <button key={c.value} className={`tab ${cat === c.value ? "tab-active" : ""}`} onClick={() => setCat(c.value)}>
            {c.emoji} {c.label}
          </button>
        ))}
      </div>

      {groups.length === 0 ? (
        <EmptyState emoji="📜" title="Belum ada kenangan di garis waktu">
          <p style={{ margin: "0 0 0.9rem" }}>Simpan momen pertama kalian, maka ia akan muncul di sini sebagai awal cerita.</p>
          <Link to="/memories" className="btn btn-primary">Tambah Kenangan</Link>
        </EmptyState>
      ) : (
        <div className="timeline">
          {groups.map((g) => (
            <div key={g.key} className="timeline-group">
              <div className="timeline-date">{g.label}</div>
              {g.memories.map((m) => {
                const c = MEMORY_CATEGORY_MAP[m.category] || MEMORY_CATEGORIES[0];
                const cover = m.assets.find((a) => a.kind === "photo");
                return (
                  <button key={m.id} className="timeline-card" onClick={() => setOpenId(m.id)}>
                    <span className="step-dot" style={{ background: c.color }} />
                    {cover ? (
                      <img src={cover.url} alt={m.title} className="timeline-thumb" loading="lazy" />
                    ) : (
                      <span className="timeline-thumb timeline-emoji" style={{ background: c.color }}>{m.mood || c.emoji}</span>
                    )}
                    <div className="grow" style={{ minWidth: 0, textAlign: "left" }}>
                      <div className="row" style={{ gap: "0.35rem", flexWrap: "wrap", marginBottom: 2 }}>
                        <span className="badge" style={{ background: c.color }}>{c.emoji} {c.label}</span>
                        <span className="tiny muted"><CalendarDays size={11} style={{ verticalAlign: "-1px" }} /> {formatDateId(m.eventDate)}</span>
                        {m.location ? <span className="tiny muted"><MapPin size={11} style={{ verticalAlign: "-1px" }} /> {m.location}</span> : null}
                      </div>
                      <div className="strong" style={{ fontSize: "1.02rem" }}>{m.title}</div>
                      {m.description ? <div className="small muted" style={{ display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>{m.description}</div> : null}
                      {m.personalMessage ? <div className="tiny" style={{ color: "#a86a80", marginTop: 3, fontStyle: "italic" }}>“{m.personalMessage.slice(0, 120)}{m.personalMessage.length > 120 ? "…" : ""}”</div> : null}
                      <div className="row" style={{ gap: "0.3rem", marginTop: 5, flexWrap: "wrap" }}>
                        {m.assets.length > 0 ? <span className="badge badge-white tiny">📎 {m.assets.length} media</span> : null}
                        {m.reactions.length > 0 ? <span className="badge badge-white tiny">💗 {m.reactions.length} reaksi</span> : null}
                        {m.comments.length > 0 ? <span className="badge badge-white tiny">💬 {m.comments.length} komentar</span> : null}
                        {bootstrap.memoryObjects.filter((o) => o.memoryId === m.id).length > 0 ? (
                          <span className="badge badge-white tiny">🌳 {bootstrap.memoryObjects.filter((o) => o.memoryId === m.id).length} objek 3D</span>
                        ) : null}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      )}

      {openId ? <MemoryDetailModal memoryId={openId} onClose={() => setOpenId(null)} /> : null}
    </div>
  );
}
