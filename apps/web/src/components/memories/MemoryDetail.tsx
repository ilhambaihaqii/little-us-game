import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  CalendarDays,
  Camera,
  Heart,
  LoaderCircle,
  MapPin,
  MessageCircle,
  Mic,
  Pencil,
  Send,
  Square,
  Trash2,
  Trees,
} from "lucide-react";
import type { Memory, MemoryAsset, MemoryCategory, MemoryObjectType, MemoryReaction } from "@little-us/types";
import {
  ALLOWED_MEDIA_TYPES,
  LIMITS,
  MEMORY_CATEGORIES,
  MEMORY_CATEGORY_MAP,
  MEMORY_OBJECTS,
  MEMORY_OBJECT_MAP,
  REACTION_EMOJIS,
  formatDateId,
  todayIso,
} from "@little-us/shared";
import { Modal } from "../Modal";
import { Avatar, ErrorNote, formatDateTime } from "../ui";
import { api, errorMessage } from "../../services/api";
import { applyBootstrapResponse, mergeBootstrapMemory, useAuthStore } from "../../stores/authStore";
import { toast } from "../../stores/toastStore";

export const MOODS = ["💗", "🥰", "😊", "🥹", "✨", "🌙", "🌸", "🎉", "☕", "🌊"];

/** Keep the bootstrap list of memory objects in sync without a full refetch. */
function syncMemoryObjectsFromBootstrap(): void {
  const cur = useAuthStore.getState().bootstrap;
  if (!cur) return;
  useAuthStore.getState().setBootstrap({
    ...cur,
    memories: cur.memories.map((m) => ({ ...m, objects: cur.memoryObjects.filter((o) => o.memoryId === m.id) })),
  });
}

// ─────────────────────────────────────────────────────────────────────────────
// Memory detail modal
// ─────────────────────────────────────────────────────────────────────────────
export function MemoryDetailModal({
  memoryId,
  onClose,
  onEdit,
}: {
  memoryId: string;
  onClose: () => void;
  onEdit?: (memory: Memory) => void;
}) {
  const bootstrap = useAuthStore((s) => s.bootstrap)!;
  const profile = bootstrap.profile;
  const memory = bootstrap.memories.find((m) => m.id === memoryId) || null;
  const objects = bootstrap.memoryObjects.filter((o) => o.memoryId === memoryId);

  const [comment, setComment] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Add-to-garden / memory-room form
  const [objType, setObjType] = useState<MemoryObjectType>("tree");
  const [objX, setObjX] = useState("2");
  const [objZ, setObjZ] = useState("12");
  const [objLabel, setObjLabel] = useState("");
  const [objRotation, setObjRotation] = useState("0");
  const [objScale, setObjScale] = useState("1");

  // Voice note recording
  const [recording, setRecording] = useState(false);
  const [recSecs, setRecSecs] = useState(0);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const streamRef = useRef<MediaStream | null>(null);
  const timerRef = useRef<number | null>(null);
  const secsRef = useRef(0);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const stopTimer = () => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
  };

  // Stop recording if the modal unmounts mid-recording.
  useEffect(() => {
    return () => {
      stopTimer();
      try {
        recorderRef.current?.stop();
      } catch {
        /* ignore */
      }
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  useEffect(() => {
    if (!memory) return;
    setError(null);
    setComment("");
    const def = MEMORY_OBJECTS.find((o) => o.zone === "garden")!;
    setObjType(def.type);
    setObjX("2");
    setObjZ("12");
    setObjLabel("");
    setObjRotation("0");
    setObjScale("1");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [memoryId]);

  if (!memory) {
    return (
      <Modal open onClose={onClose} title="Kenangan tidak ditemukan">
        <p className="muted small">Kenangan ini mungkin sudah dihapus.</p>
      </Modal>
    );
  }

  const toggleReaction = async (emoji: string) => {
    setError(null);
    try {
      const res = await api.toggleMemoryReaction(memory.id, emoji);
      // The route returns the memory without `objects`; keep them from the local objects list.
      mergeBootstrapMemory({ ...res.memory, reactions: res.reactions as MemoryReaction[], objects });
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  const uploadFile = async (file: File, durationSeconds?: number) => {
    setError(null);
    if (!ALLOWED_MEDIA_TYPES.includes(file.type)) {
      setError("Tipe file tidak didukung. Gunakan JPG/PNG/WEBP/GIF, MP4/WEBM/MOV, atau MP3/WAV/OGG/M4A/WEBM.");
      return;
    }
    const limit = file.type.startsWith("audio/") ? LIMITS.audioBytes : LIMITS.uploadBytes;
    if (file.size > limit) {
      setError(`Ukuran file terlalu besar (maksimal ${Math.round(limit / 1024 / 1024)} MB).`);
      return;
    }
    setBusy("upload");
    try {
      const res = await api.uploadMemoryAsset(memory.id, file, durationSeconds ?? null);
      applyBootstrapResponse(res);
      toast.success("Media berhasil ditambahkan ke kenangan ini 📸");
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(null);
    }
  };

  const onPickFile = async (file: File | undefined | null) => {
    if (!file) return;
    let duration: number | undefined;
    if (file.type.startsWith("video/") || file.type.startsWith("audio/")) {
      duration = await new Promise<number | undefined>((resolve) => {
        try {
          const el = document.createElement(file.type.startsWith("video/") ? "video" : "audio");
          const url = URL.createObjectURL(file);
          const done = (v?: number) => {
            URL.revokeObjectURL(url);
            resolve(v && Number.isFinite(v) ? Math.round(v * 10) / 10 : undefined);
          };
          el.preload = "metadata";
          el.onloadedmetadata = () => done((el as HTMLMediaElement).duration);
          el.onerror = () => done(undefined);
          el.src = url;
          window.setTimeout(() => done(undefined), 3500);
        } catch {
          resolve(undefined);
        }
      });
    }
    await uploadFile(file, duration);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const startRecording = async () => {
    setError(null);
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setError("Browser ini belum mendukung perekaman suara. Kamu bisa mengunggah file audio sebagai gantinya.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const mime = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg"].find((m) => MediaRecorder.isTypeSupported(m)) || "";
      const rec = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream);
      recorderRef.current = rec;
      chunksRef.current = [];
      secsRef.current = 0;
      setRecSecs(0);
      rec.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      rec.onstop = async () => {
        stopTimer();
        const type = (rec.mimeType || "audio/webm").split(";")[0];
        stream.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
        recorderRef.current = null;
        const blob = new Blob(chunksRef.current, { type });
        chunksRef.current = [];
        if (blob.size > 0) {
          const ext = type.includes("mp4") ? "m4a" : type.includes("ogg") ? "ogg" : "webm";
          const file = new File([blob], `voice-note-${Date.now()}.${ext}`, { type });
          await uploadFile(file, secsRef.current);
        }
        setRecording(false);
        setRecSecs(0);
      };
      rec.start();
      setRecording(true);
      timerRef.current = window.setInterval(() => {
        secsRef.current += 1;
        setRecSecs(secsRef.current);
        if (secsRef.current >= 90) {
          try {
            rec.stop();
          } catch {
            /* ignore */
          }
        }
      }, 1000);
    } catch {
      setError("Tidak bisa mengakses mikrofon. Periksa izin mikrofon di browser lalu coba lagi.");
    }
  };

  const stopRecording = () => {
    try {
      recorderRef.current?.stop();
    } catch {
      /* ignore */
    }
  };

  const deleteAsset = async (asset: MemoryAsset) => {
    if (!window.confirm(`Hapus ${asset.kind === "photo" ? "foto" : asset.kind === "video" ? "video" : "rekaman suara"} ini dari kenangan?`)) return;
    setError(null);
    setBusy("asset:" + asset.id);
    try {
      const res = await api.deleteMemoryAsset(memory.id, asset.id);
      applyBootstrapResponse(res);
      toast.info("Media dihapus dari kenangan.");
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(null);
    }
  };

  const submitComment = async (e: FormEvent) => {
    e.preventDefault();
    const body = comment.trim();
    if (!body) return;
    setError(null);
    setBusy("comment");
    try {
      const res = await api.addMemoryComment(memory.id, body);
      mergeBootstrapMemory({ ...res.memory, objects });
      setComment("");
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(null);
    }
  };

  const selectedObjDef = MEMORY_OBJECT_MAP[objType];
  const zone = selectedObjDef?.zone || "garden";

  const pickObjectType = (t: MemoryObjectType) => {
    setObjType(t);
    const def = MEMORY_OBJECT_MAP[t];
    if (def.zone === "garden") {
      setObjZ("12");
      setObjX("2");
    } else {
      setObjX("9.5");
      setObjZ("1.6");
    }
  };

  const addObject = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    const x = Number(objX);
    const z = Number(objZ);
    if (!Number.isFinite(x) || !Number.isFinite(z)) return setError("Koordinat objek tidak valid.");
    setBusy("object");
    try {
      const res = await api.addMemoryObject({
        memoryId: memory.id,
        objectType: objType,
        x,
        z,
        rotation: Number(objRotation) || 0,
        scale: Number(objScale) || 1,
        label: objLabel.trim() || memory.title.slice(0, 48),
      });
      applyBootstrapResponse(res);
      syncMemoryObjectsFromBootstrap();
      toast.success(`${selectedObjDef.label} ditambahkan ke ${zone === "garden" ? "Memory Garden" : "Memory Room"} ${selectedObjDef.emoji}`);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(null);
    }
  };

  const deleteMemory = async () => {
    if (!window.confirm(`Hapus kenangan "${memory.title}" beserta semua media & objek 3D-nya? Tindakan ini tidak bisa dibatalkan.`)) return;
    setError(null);
    setBusy("delete");
    try {
      const res = await api.deleteMemory(memory.id);
      applyBootstrapResponse(res);
      toast.info("Kenangan dihapus.");
      onClose();
    } catch (err) {
      setError(errorMessage(err));
      setBusy(null);
    }
  };

  const cat = MEMORY_CATEGORY_MAP[memory.category] || MEMORY_CATEGORIES[0];

  return (
    <Modal open onClose={onClose} wide title={
      <span style={{ display: "inline-flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
        <span>{memory.mood || cat.emoji}</span> {memory.title}
      </span>
    }>
      <div className="col" style={{ gap: "0.9rem" }}>
        {/* Meta row */}
        <div className="row" style={{ gap: "0.4rem", flexWrap: "wrap" }}>
          <span className="badge" style={{ background: cat.color }}>{cat.emoji} {cat.label}</span>
          <span className="badge badge-white"><CalendarDays size={12} /> {formatDateId(memory.eventDate)}</span>
          {memory.location ? <span className="badge badge-white"><MapPin size={12} /> {memory.location}</span> : null}
          <span className="badge badge-white">✍️ {memory.authorName || "Kalian"}</span>
          {objects.length > 0 ? <span className="badge badge-lav tiny">🌳 {objects.length} objek 3D</span> : null}
        </div>

        {/* Media */}
        <div>
          <div className="row-between mb-1">
            <span className="label" style={{ margin: 0 }}>Media Kenangan ({memory.assets.length}/{LIMITS.maxAssetsPerMemory})</span>
            <div className="row" style={{ gap: "0.4rem" }}>
              <button className="btn btn-soft btn-sm" disabled={busy !== null || recording || memory.assets.length >= LIMITS.maxAssetsPerMemory} onClick={() => fileInputRef.current?.click()}>
                {busy === "upload" ? <LoaderCircle className="spin" size={15} /> : <Camera size={15} />} Unggah Foto / Video / Audio
              </button>
              <button
                className={`btn btn-sm ${recording ? "btn-danger" : "btn-lav"}`}
                disabled={busy !== null || memory.assets.length >= LIMITS.maxAssetsPerMemory}
                onClick={() => (recording ? stopRecording() : void startRecording())}
                title="Rekam voice note langsung dari mikrofon"
              >
                {recording ? <><Square size={13} /> Berhenti ({recSecs} dtk)</> : <><Mic size={15} /> Rekam Voice Note</>}
              </button>
            </div>
            <input
              ref={fileInputRef}
              type="file"
              accept={ALLOWED_MEDIA_TYPES.join(",")}
              style={{ display: "none" }}
              onChange={(e) => void onPickFile(e.target.files?.[0])}
            />
          </div>
          {recording ? (
            <div className="notice notice-pink small mb-1">
              🎙️ Sedang merekam... ({recSecs} detik). Tekan “Berhenti” untuk menyimpan voice note (maksimal 90 detik).
            </div>
          ) : null}

          {memory.assets.length === 0 ? (
            <div className="empty card" style={{ padding: "1.1rem", borderRadius: 18 }}>
              <div className="small muted">Belum ada foto, video, atau voice note. Tambahkan momen favorit kalian di sini 📸</div>
            </div>
          ) : (
            <div className="asset-strip">
              {memory.assets.map((asset) => (
                <div key={asset.id} className="asset-thumb" style={{ cursor: "default" }}>
                  {asset.kind === "photo" ? (
                    <a href={asset.url} target="_blank" rel="noreferrer" style={{ display: "block", height: "100%" }}>
                      <img src={asset.url} alt={asset.fileName} loading="lazy" />
                    </a>
                  ) : asset.kind === "video" ? (
                    <video src={asset.url} controls preload="metadata" playsInline />
                  ) : (
                    <div className="audio-box">
                      <div style={{ fontSize: "1.6rem" }}>🎙️</div>
                      <div className="tiny strong" style={{ padding: "0 0.4rem", textAlign: "center", wordBreak: "break-word" }}>{asset.fileName}</div>
                      {asset.durationSeconds ? <div className="tiny muted">{Math.round(asset.durationSeconds)} dtk</div> : null}
                      <audio src={asset.url} controls preload="none" style={{ width: "92%", height: 34 }} />
                    </div>
                  )}
                  <button
                    className="asset-remove"
                    title="Hapus media ini"
                    disabled={busy !== null}
                    onClick={() => void deleteAsset(asset)}
                    aria-label="Hapus media"
                  >
                    <Trash2 size={13} />
                  </button>
                  <span className="badge badge-white tiny" style={{ position: "absolute", left: 6, top: 6 }}>
                    {asset.kind === "photo" ? "📷 Foto" : asset.kind === "video" ? "🎬 Video" : "🎙️ Audio"}
                    {asset.durationSeconds && asset.kind !== "photo" ? ` · ${Math.round(asset.durationSeconds)}s` : ""}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Story */}
        {memory.description ? (
          <div>
            <div className="label mb-1">Cerita</div>
            <p className="small" style={{ margin: 0, whiteSpace: "pre-wrap" }}>{memory.description}</p>
          </div>
        ) : null}
        {memory.personalMessage ? (
          <div className="quote-box small">
            <div className="tiny muted strong mb-1" style={{ textTransform: "uppercase", letterSpacing: "0.08em" }}>Pesan pribadi 💌</div>
            <div style={{ whiteSpace: "pre-wrap" }}>{memory.personalMessage}</div>
          </div>
        ) : null}

        {/* Reactions */}
        <div>
          <div className="label mb-1">Reaksi Kalian</div>
          <div className="reaction-row">
            {REACTION_EMOJIS.map((emoji) => {
              const mine = memory.reactions.filter((r) => r.emoji === emoji);
              const mineCount = mine.length;
              const mineByMe = mine.some((r) => r.userId === profile.id);
              return (
                <button
                  key={emoji}
                  className={`reaction-btn ${mineByMe ? "active" : ""}`}
                  onClick={() => void toggleReaction(emoji)}
                  title={`${mineCount} reaksi · klik untuk ${mineByMe ? "membatalkan" : "memberi"} reaksi`}
                >
                  {emoji} {mineCount > 0 ? <span className="strong">{mineCount}</span> : null}
                </button>
              );
            })}
          </div>
        </div>

        {/* Comments */}
        <div>
          <div className="label mb-1"><MessageCircle size={13} style={{ verticalAlign: "-2px" }} /> Komentar ({memory.comments.length})</div>
          <div className="col" style={{ gap: "0.5rem" }}>
            {memory.comments.length === 0 ? (
              <div className="tiny muted">Belum ada komentar. Tinggalkan pesan manis untuk pasanganmu 💗</div>
            ) : (
              memory.comments.map((c) => {
                const member = bootstrap.members.find((m) => m.userId === c.authorId);
                const name = c.authorName || member?.displayName || "Anggota";
                return (
                  <div key={c.id} className="comment-row">
                    <Avatar name={name} color={member?.avatarColor} size="sm" />
                    <div className="grow">
                      <div className="tiny"><strong>{name}</strong> <span className="faint">· {formatDateTime(c.createdAt)}</span></div>
                      <div className="small" style={{ whiteSpace: "pre-wrap" }}>{c.body}</div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
          <form className="row mt-2" onSubmit={submitComment} style={{ gap: "0.4rem" }}>
            <input
              className="input grow"
              placeholder="Tulis komentar manis..."
              value={comment}
              maxLength={LIMITS.comment.max}
              onChange={(e) => setComment(e.target.value)}
            />
            <button className="btn btn-primary" type="submit" disabled={!comment.trim() || busy === "comment"}>
              {busy === "comment" ? <LoaderCircle className="spin" size={15} /> : <Send size={15} />} Kirim
            </button>
          </form>
        </div>

        {/* 3D objects for this memory */}
        <div className="card card-pad" style={{ borderRadius: 20 }}>
          <div className="row-between mb-1">
            <span className="strong small"><Trees size={15} style={{ verticalAlign: "-2px" }} /> Objek 3D Kenangan Ini ({objects.length})</span>
            <span className="tiny muted">Menghapus objek 3D tidak menghapus kenangan asli</span>
          </div>
          {objects.length > 0 ? (
            <div className="col mb-2" style={{ gap: "0.3rem" }}>
              {objects.map((o) => (
                <div key={o.id} className="object-row">
                  <span className="object-ico">{MEMORY_OBJECT_MAP[o.objectType]?.emoji || "💗"}</span>
                  <div className="grow">
                    <div className="strong small">{o.label || MEMORY_OBJECT_MAP[o.objectType]?.label}</div>
                    <div className="tiny muted">{MEMORY_OBJECT_MAP[o.objectType]?.label} · {o.zone === "garden" ? "Memory Garden" : "Memory Room"} · ({o.x.toFixed(1)}, {o.z.toFixed(1)}) · skala {Math.round(o.scale * 100)}%</div>
                  </div>
                  <span className="badge badge-white tiny">{o.zone === "garden" ? "Taman" : "Room"}</span>
                </div>
              ))}
            </div>
          ) : (
            <div className="tiny muted mb-2">Kenangan ini belum diwujudkan menjadi objek 3D. Ubah menjadi pohon, air mancur, bingkai foto, dan lainnya!</div>
          )}

          <form onSubmit={addObject} className="col" style={{ gap: "0.5rem" }}>
            <div className="label" style={{ margin: 0 }}>Jadikan Objek 3D Baru</div>
            <div className="choice-row">
              {MEMORY_OBJECTS.map((o) => (
                <button key={o.type} type="button" className={`choice ${objType === o.type ? "choice-active" : ""}`} onClick={() => pickObjectType(o.type)} title={o.description}>
                  {o.emoji} {o.label}
                </button>
              ))}
            </div>
            <div className="tiny muted">
              {selectedObjDef.description} Objek akan ditempatkan di <strong>{zone === "garden" ? "Memory Garden (taman, di belakang rumah)" : "Memory Room (ruangan kanan dalam rumah)"}</strong> dan bisa digeser langsung di Dunia 3D / House Editor.
            </div>
            <div className="form-grid">
              <label className="field">
                <span className="label">Label objek</span>
                <input className="input input-sm" placeholder={memory.title} value={objLabel} maxLength={48} onChange={(e) => setObjLabel(e.target.value)} />
              </label>
              <label className="field">
                <span className="label">Koordinat X</span>
                <input className="input input-sm" type="number" step="0.5" min={-18} max={18} value={objX} onChange={(e) => setObjX(e.target.value)} />
              </label>
              <label className="field">
                <span className="label">Koordinat Z</span>
                <input className="input input-sm" type="number" step="0.5" value={objZ} onChange={(e) => setObjZ(e.target.value)} />
              </label>
              <label className="field">
                <span className="label">Skala · {Number(objScale).toFixed(2)}×</span>
                <input type="range" min={0.6} max={1.8} step={0.05} value={objScale} onChange={(e) => setObjScale(e.target.value)} style={{ accentColor: "#e98fae" }} />
              </label>
            </div>
            <div className="row" style={{ gap: "0.4rem", flexWrap: "wrap" }}>
              <button type="button" className="btn btn-secondary btn-xs" onClick={() => setObjRotation(String((Number(objRotation) - Math.PI / 8).toFixed(3)))}>↺ Putar</button>
              <button type="button" className="btn btn-secondary btn-xs" onClick={() => setObjRotation(String((Number(objRotation) + Math.PI / 8).toFixed(3)))}>↻ Putar</button>
              <span className="tiny muted">Rotasi {Math.round((Number(objRotation) * 180) / Math.PI)}°</span>
              <button className="btn btn-lav btn-sm" type="submit" disabled={busy === "object"}>
                {busy === "object" ? <LoaderCircle className="spin" size={15} /> : <Trees size={15} />} Tambahkan {selectedObjDef.emoji} ke {zone === "garden" ? "Memory Garden" : "Memory Room"}
              </button>
            </div>
          </form>
        </div>

        <ErrorNote message={error} />

        {/* Footer actions */}
        <div className="row-between" style={{ gap: "0.5rem", flexWrap: "wrap", borderTop: "1px solid var(--line)", paddingTop: "0.8rem" }}>
          <button className="btn btn-danger btn-sm" onClick={() => void deleteMemory()} disabled={busy !== null}>
            {busy === "delete" ? <LoaderCircle className="spin" size={15} /> : <Trash2 size={15} />} Hapus Kenangan
          </button>
          <div className="row" style={{ gap: "0.45rem" }}>
            {onEdit ? (
              <button className="btn btn-secondary btn-sm" onClick={() => onEdit(memory)}>
                <Pencil size={15} /> Edit Info Kenangan
              </button>
            ) : null}
            <button className="btn btn-primary btn-sm" onClick={onClose}><Heart size={15} /> Selesai</button>
          </div>
        </div>
      </div>
    </Modal>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Create / edit memory form modal
// ─────────────────────────────────────────────────────────────────────────────
export function MemoryFormModal({
  open,
  memory,
  onClose,
  onSaved,
}: {
  open: boolean;
  memory: Memory | null;
  onClose: () => void;
  onSaved: (memory: Memory) => void;
}) {
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<MemoryCategory>("kenangan");
  const [eventDate, setEventDate] = useState(todayIso());
  const [location, setLocation] = useState("");
  const [mood, setMood] = useState("💗");
  const [description, setDescription] = useState("");
  const [personalMessage, setPersonalMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (memory) {
      setTitle(memory.title);
      setCategory(memory.category);
      setEventDate(memory.eventDate);
      setLocation(memory.location);
      setMood(memory.mood || "💗");
      setDescription(memory.description);
      setPersonalMessage(memory.personalMessage);
    } else {
      setTitle("");
      setCategory("kenangan");
      setEventDate(todayIso());
      setLocation("");
      setMood("💗");
      setDescription("");
      setPersonalMessage("");
    }
  }, [open, memory]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    const t = title.trim();
    if (!t) return setError("Judul kenangan wajib diisi.");
    if (!eventDate) return setError("Tanggal kenangan wajib diisi.");
    setBusy(true);
    try {
      if (memory) {
        const res = await api.updateMemory(memory.id, { title: t, category, eventDate, location, mood, description, personalMessage });
        applyBootstrapResponse(res);
        toast.success("Kenangan berhasil diperbarui ✨");
        onSaved(res.memory);
      } else {
        const res = await api.createMemory({ title: t, category, eventDate, location, mood, description, personalMessage });
        applyBootstrapResponse(res);
        toast.success("Kenangan baru tersimpan! Sekarang tambahkan foto, video, atau voice note 💗");
        onSaved(res.memory);
      }
      onClose();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title={memory ? "Edit Info Kenangan" : "Simpan Kenangan Baru"}>
      <form className="col" onSubmit={submit}>
        <label className="field">
          <span className="label">Judul kenangan</span>
          <input className="input" placeholder="Misalnya: Kencan pertama di kafe kecil" value={title} maxLength={LIMITS.memoryTitle.max} onChange={(e) => setTitle(e.target.value)} required />
        </label>
        <div className="form-grid">
          <label className="field">
            <span className="label">Kategori</span>
            <select className="select" value={category} onChange={(e) => setCategory(e.target.value as MemoryCategory)}>
              {MEMORY_CATEGORIES.map((c) => (
                <option key={c.value} value={c.value}>{c.emoji} {c.label}</option>
              ))}
            </select>
          </label>
          <label className="field">
            <span className="label">Tanggal kejadian</span>
            <input className="input" type="date" value={eventDate} onChange={(e) => setEventDate(e.target.value)} required />
          </label>
          <label className="field">
            <span className="label">Lokasi (opsional)</span>
            <input className="input" placeholder="Misalnya: Kafe Sudut Kota" value={location} maxLength={80} onChange={(e) => setLocation(e.target.value)} />
          </label>
          <div className="field">
            <span className="label">Suasana hati</span>
            <div className="choice-row">
              {MOODS.map((m) => (
                <button key={m} type="button" className={`choice ${mood === m ? "choice-active" : ""}`} style={{ padding: "0.3rem 0.5rem" }} onClick={() => setMood(m)} aria-label={`Mood ${m}`}>
                  {m}
                </button>
              ))}
            </div>
          </div>
        </div>
        <label className="field">
          <span className="label">Cerita kenangan</span>
          <textarea className="textarea" rows={4} placeholder="Ceritakan momen itu: apa yang terjadi, bagaimana perasaan kalian..." value={description} maxLength={LIMITS.memoryDescription.max} onChange={(e) => setDescription(e.target.value)} />
        </label>
        <label className="field">
          <span className="label">Pesan pribadi untuk pasangan (opsional)</span>
          <textarea className="textarea" rows={2} placeholder="Terima kasih sudah ada di hari itu... 💌" value={personalMessage} maxLength={LIMITS.memoryDescription.max} onChange={(e) => setPersonalMessage(e.target.value)} />
        </label>
        {category === "tanggal_spesial" || category === "anniversary" || category === "ulang_tahun" ? (
          <div className="notice small">🗓️ Kenangan dengan kategori ini akan otomatis muncul sebagai pengingat tahunan di Dashboard.</div>
        ) : null}
        <ErrorNote message={error} />
        <div className="row" style={{ justifyContent: "flex-end" }}>
          <button type="button" className="btn btn-ghost" onClick={onClose}>Batal</button>
          <button type="submit" className="btn btn-primary" disabled={busy}>
            {busy ? <LoaderCircle className="spin" size={16} /> : <Heart size={16} />} {memory ? "Simpan Perubahan" : "Simpan Kenangan"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
