import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ExternalLink, LoaderCircle, MapPin, RotateCcw, RotateCw, Save, Trash2, Trees } from "lucide-react";
import type { MemoryObject } from "@little-us/types";
import { MEMORY_OBJECTS, MEMORY_OBJECT_MAP } from "@little-us/shared";
import { useAuthStore, applyBootstrapResponse } from "../../stores/authStore";
import { api, errorMessage } from "../../services/api";
import { toast } from "../../stores/toastStore";
import { ThreePreview } from "../ThreePreview";
import type { PreviewContent } from "../ThreePreview";
import { createMemoryObjectModel } from "../../game/memoryObjectModelLoader";
import { EmptyState, ErrorNote, PageHead } from "../ui";
import { MemoryDetailModal } from "./MemoryDetail";

export function MemoryZoneManager({ zone }: { zone: "garden" | "memory_room" }) {
  const bootstrap = useAuthStore((s) => s.bootstrap)!;
  const isGarden = zone === "garden";
  const zoneLabel = isGarden ? "Memory Garden" : "Memory Room";
  const objects = useMemo(() => bootstrap.memoryObjects.filter((o) => o.zone === zone), [bootstrap.memoryObjects, zone]);
  const allowedTypes = MEMORY_OBJECTS.filter((o) => o.zone === zone);

  const [selectedId, setSelectedId] = useState<string | null>(objects[0]?.id ?? null);
  useEffect(() => {
    if (selectedId && !objects.some((o) => o.id === selectedId)) setSelectedId(objects[0]?.id ?? null);
    if (!selectedId && objects.length > 0) setSelectedId(objects[0].id);
  }, [objects, selectedId]);
  const selected = objects.find((o) => o.id === selectedId) || null;

  const [label, setLabel] = useState("");
  const [scale, setScale] = useState(1);
  const [rotation, setRotation] = useState(0);
  const [posX, setPosX] = useState("0");
  const [posZ, setPosZ] = useState("10");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [openMemoryId, setOpenMemoryId] = useState<string | null>(null);

  useEffect(() => {
    if (!selected) return;
    setLabel(selected.label);
    setScale(selected.scale);
    setRotation(selected.rotation);
    setPosX(String(selected.x));
    setPosZ(String(selected.z));
    setError(null);
  }, [selected?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const memoryOf = (o: MemoryObject) => bootstrap.memories.find((m) => m.id === o.memoryId);

  const previewContent = useMemo<PreviewContent | null>(() => {
    if (!selected) return null;
    const mem = bootstrap.memories.find((m) => m.id === selected.memoryId);
    const def = MEMORY_OBJECT_MAP[selected.objectType];
    const model = createMemoryObjectModel(selected.objectType, { emoji: mem?.mood || def?.emoji || "💗" });
    // Reflect the edited scale live in the preview.
    model.scale.setScalar(scale);
    return { object: model, height: selected.objectType === "tree" || selected.objectType === "photo_frame" ? 2.6 : 1.8 };
  }, [selected?.id, selected?.objectType, selected?.memoryId, scale, bootstrap.memories]); // eslint-disable-line react-hooks/exhaustive-deps

  const save = async () => {
    if (!selected) return;
    setError(null);
    const x = Number(posX);
    const z = Number(posZ);
    if (!Number.isFinite(x) || !Number.isFinite(z)) return setError("Koordinat tidak valid.");
    setBusy("save");
    try {
      const res = await api.updateMemoryObject(selected.id, {
        label: label.trim() || selected.label,
        scale: Math.max(0.6, Math.min(1.8, scale)),
        rotation,
        x,
        z,
      });
      applyBootstrapResponse(res);
      toast.success("Objek 3D diperbarui! Perubahan langsung tampil di dunia 🎉");
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(null);
    }
  };

  const removeObject = async () => {
    if (!selected) return;
    const ok = window.confirm(
      `Hapus objek 3D "${selected.label}" dari ${zoneLabel}?\n\nKenangan asli, foto, video, dan voice note-nya TIDAK akan terhapus — hanya pajangan 3D-nya yang dilepas.`,
    );
    if (!ok) return;
    setError(null);
    setBusy("delete");
    try {
      const res = await api.deleteMemoryObject(selected.id);
      applyBootstrapResponse(res);
      toast.success("Objek 3D dilepas. Kenangan asli & medianya tetap aman di Memories 💗");
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(null);
    }
  };

  const memoriesWithoutObject = bootstrap.memories.filter((m) => !bootstrap.memoryObjects.some((o) => o.memoryId === m.id));

  return (
    <div>
      <PageHead
        eyebrow={zoneLabel}
        title={isGarden ? "Memory Garden — Taman Kenangan" : "Memory Room — Ruang Kenangan"}
        desc={
          isGarden
            ? "Setiap kenangan bisa diwujudkan menjadi pohon, air mancur, bunga, bangku, kotak surat, atau monumen di taman belakang rumah. Klik objek di dunia 3D untuk membaca kenangannya."
            : "Pajang bingkai foto kenangan di ruangan khusus di sisi kanan rumah. Bingkai menampilkan foto asli dari kenangan kalian dan bisa diatur posisi, rotasi, serta ukurannya."
        }
        actions={
          <>
            <Link to={isGarden ? "/memories/room" : "/memories/garden"} className="btn btn-secondary btn-sm">
              {isGarden ? "🖼️ Ke Memory Room" : "🌳 Ke Memory Garden"}
            </Link>
            <Link to={`/world?focus=${zone}`} className="btn btn-primary btn-sm">
              <Trees size={15} /> Buka di Dunia 3D <ExternalLink size={13} />
            </Link>
          </>
        }
      />

      <div className="notice notice-mint small mb-2">
        💡 {isGarden ? "Objek di taman juga bisa digeser langsung di Dunia 3D atau House Editor." : "Di dunia 3D, klik bingkai foto untuk membaca kenangannya. Pindahkan bingkai dengan mode Edit Rumah."} Menghapus objek 3D <strong>tidak pernah</strong> menghapus kenangan asli maupun media yang tersimpan.
      </div>

      {objects.length === 0 ? (
        <EmptyState emoji={isGarden ? "🌳" : "🖼️"} title={`${zoneLabel} masih kosong`}>
          <p style={{ margin: "0 0 0.9rem" }}>
            Buka salah satu kenangan kalian lalu pilih <strong>“Jadikan Objek 3D”</strong> untuk menambahkan {allowedTypes.map((t) => t.label.toLowerCase()).join(", ")} ke {zoneLabel}.
          </p>
          <Link to="/memories" className="btn btn-primary">Buka Memories</Link>
        </EmptyState>
      ) : (
        <div className="creator-layout" style={{ gridTemplateColumns: "minmax(0, 1fr) minmax(0, 380px)" }}>
          <div className="col" style={{ gap: "0.7rem" }}>
            {objects.map((o) => {
              const mem = memoryOf(o);
              const def = MEMORY_OBJECT_MAP[o.objectType];
              const active = o.id === selectedId;
              const cover = mem?.assets.find((a) => a.kind === "photo");
              return (
                <button
                  key={o.id}
                  className="object-row"
                  style={{ cursor: "pointer", textAlign: "left", border: active ? "2px solid #c7b2ec" : "2px solid transparent", background: active ? "#faf5ff" : undefined }}
                  onClick={() => setSelectedId(o.id)}
                >
                  {cover && o.objectType === "photo_frame" ? (
                    <img src={cover.url} alt={o.label} className="object-photo" />
                  ) : (
                    <span className="object-ico" style={{ width: 46, height: 46, fontSize: "1.5rem" }}>{def?.emoji || "💗"}</span>
                  )}
                  <div className="grow" style={{ minWidth: 0 }}>
                    <div className="strong">{o.label || def?.label || "Objek"}</div>
                    <div className="tiny muted">
                      {def?.label} · dari kenangan “{mem?.title || "Kenangan"}”{mem ? ` · ${mem.eventDate}` : ""}
                    </div>
                    <div className="tiny faint">
                      <MapPin size={11} style={{ verticalAlign: "-1px" }} /> ({o.x.toFixed(1)}, {o.z.toFixed(1)}) · skala {Math.round(o.scale * 100)}% · rotasi {Math.round((o.rotation * 180) / Math.PI)}°
                    </div>
                  </div>
                  <span className="badge badge-white tiny">Atur</span>
                </button>
              );
            })}

            {memoriesWithoutObject.length > 0 ? (
              <div className="card card-pad">
                <div className="label mb-1">Kenangan yang belum punya objek 3D</div>
                <div className="row" style={{ gap: "0.4rem", flexWrap: "wrap" }}>
                  {memoriesWithoutObject.map((m) => (
                    <button key={m.id} className="chip" onClick={() => setOpenMemoryId(m.id)} title="Buka kenangan & jadikan objek 3D">
                      {m.mood || "💗"} {m.title} <span className="badge badge-lav tiny">+ Objek 3D</span>
                    </button>
                  ))}
                </div>
              </div>
            ) : null}
          </div>

          <div>
            {selected ? (
              <div className="card card-pad col" style={{ gap: "0.6rem", position: "sticky", top: "1rem" }}>
                <div className="preview" style={{ height: 280, borderRadius: 20 }}>
                  <ThreePreview content={previewContent} autoRotate hint="Pratinjau objek 3D" />
                </div>
                <div>
                  <div className="strong">{MEMORY_OBJECT_MAP[selected.objectType]?.emoji} {MEMORY_OBJECT_MAP[selected.objectType]?.label}</div>
                  <div className="tiny muted">Dari kenangan: {memoryOf(selected)?.title || "Kenangan"}</div>
                </div>
                <label className="field">
                  <span className="label">Label objek</span>
                  <input className="input" value={label} maxLength={48} onChange={(e) => setLabel(e.target.value)} />
                </label>
                <label className="field">
                  <span className="label">Ukuran · {Math.round(scale * 100)}%</span>
                  <input type="range" min={0.6} max={1.8} step={0.05} value={scale} onChange={(e) => setScale(Number(e.target.value))} style={{ accentColor: "#e98fae" }} />
                </label>
                <div className="field">
                  <span className="label">Rotasi · {Math.round(((rotation * 180) / Math.PI) % 360)}°</span>
                  <div className="row" style={{ gap: "0.4rem" }}>
                    <button type="button" className="btn btn-secondary btn-sm" onClick={() => setRotation((r) => r - Math.PI / 8)}><RotateCcw size={15} /> Putar kiri</button>
                    <button type="button" className="btn btn-secondary btn-sm" onClick={() => setRotation((r) => r + Math.PI / 8)}><RotateCw size={15} /> Putar kanan</button>
                  </div>
                </div>
                <div className="form-grid">
                  <label className="field">
                    <span className="label">Posisi X ({isGarden ? "-18…18" : "4.8…18"})</span>
                    <input className="input input-sm" type="number" step="0.5" value={posX} onChange={(e) => setPosX(e.target.value)} />
                  </label>
                  <label className="field">
                    <span className="label">Posisi Z ({isGarden ? "6.4…18.4" : "-1.8…4.4"})</span>
                    <input className="input input-sm" type="number" step="0.5" value={posZ} onChange={(e) => setPosZ(e.target.value)} />
                  </label>
                </div>
                <ErrorNote message={error} />
                <button className="btn btn-primary" onClick={() => void save()} disabled={busy !== null}>
                  {busy === "save" ? <LoaderCircle className="spin" size={16} /> : <Save size={16} />} Simpan Perubahan
                </button>
                <div className="row" style={{ gap: "0.4rem" }}>
                  <button className="btn btn-secondary btn-sm grow" onClick={() => setOpenMemoryId(selected.memoryId)}>Lihat Kenangan Asli</button>
                  <button className="btn btn-danger btn-sm" onClick={() => void removeObject()} disabled={busy !== null} title="Hanya objek 3D yang dihapus">
                    {busy === "delete" ? <LoaderCircle className="spin" size={15} /> : <Trash2 size={15} />} Hapus Objek 3D
                  </button>
                </div>
                <div className="tiny muted">
                  Menghapus objek hanya melepas pajangan 3D dari {zoneLabel}. Kenangan, foto, video, voice note, komentar, dan reaksi tetap tersimpan utuh di Memories.
                </div>
              </div>
            ) : null}
          </div>
        </div>
      )}

      {openMemoryId ? <MemoryDetailModal memoryId={openMemoryId} onClose={() => setOpenMemoryId(null)} /> : null}
    </div>
  );
}
