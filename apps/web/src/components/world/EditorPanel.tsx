import { useEffect, useState } from "react";
import { Coins, Move, RotateCcw, RotateCw, ShoppingBag, Trash2, Undo2, X } from "lucide-react";
import type { RoomZone } from "@little-us/types";
import { FURNITURE_BY_ID, FURNITURE_CATALOG, MEMORY_OBJECT_MAP, ZONES, ZONE_LABEL, clampToWorld, formatCoins, zoneAt } from "@little-us/shared";
import type { ClientWorldSnapshot } from "../../stores/worldStore";
import { useWorldStore } from "../../stores/worldStore";
import { useAuthStore } from "../../stores/authStore";
import type { SceneSelection } from "../../game/world/WorldScene";
import { api, errorMessage } from "../../services/api";
import { applyBootstrapResponse } from "../../stores/authStore";
import { toast } from "../../stores/toastStore";

const ROOM_CENTER: Record<RoomZone, [number, number]> = {
  living: [0, 2.4],
  bedroom: [-9, -5.5],
  kitchen: [10.5, -5.5],
  bathroom: [-10, 1.2],
  memory_room: [11.2, 1.2],
  balcony: [0, 5.25],
  garden: [-2, 10.5],
};

function placementSpot(room: RoomZone, index: number): { x: number; z: number } {
  const [cx, cz] = ROOM_CENTER[room] || [0, 2];
  const dx = ((index % 3) - 1) * 2.1;
  const dz = (Math.floor(index / 3) % 3 - 1) * 1.5;
  const p = clampToWorld(cx + dx, cz + dz);
  if (room === "garden") return { x: p.x, z: Math.max(7, Math.min(17.5, p.z)) };
  return p;
}

export function EditorPanel({
  snapshot,
  selected,
  onSelect,
  onClose,
}: {
  snapshot: ClientWorldSnapshot;
  selected: SceneSelection | null;
  onSelect: (sel: SceneSelection | null) => void;
  onClose: () => void;
}) {
  const send = useWorldStore((s) => s.send);
  const status = useWorldStore((s) => s.status);
  const bootstrap = useAuthStore((s) => s.bootstrap)!;
  const coins = snapshot.coins || bootstrap.couple?.coins || 0;
  const [tab, setTab] = useState<"mine" | "buy">("mine");
  const [roomFilter, setRoomFilter] = useState<string>("all");
  const [labelDraft, setLabelDraft] = useState("");

  const selFurniture = selected?.kind === "furniture" ? snapshot.furniture[selected.id] : null;
  const selMemObj = selected?.kind === "memoryObject" ? snapshot.memoryObjects[selected.id] : null;

  useEffect(() => {
    setLabelDraft(selMemObj?.label || "");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selMemObj?.id]);

  const canEdit = status === "connected";
  const allFurniture = Object.values(snapshot.furniture);
  const placed = allFurniture.filter((f) => f.placed);
  const unplaced = allFurniture.filter((f) => !f.placed);
  const catalog = FURNITURE_CATALOG.filter((c) => roomFilter === "all" || c.roomHint === roomFilter);

  const buy = (catalogId: string) => {
    if (!send("furniture:buy", { catalogId })) toast.error("Belum terhubung ke dunia.");
  };

  const place = (id: string, room: RoomZone, index: number) => {
    const spot = placementSpot(room, index);
    const pos = clampToWorld(spot.x, spot.z);
    if (!send("furniture:update", { id, placed: true, x: pos.x, z: pos.z, room: zoneAt(pos.x, pos.z) })) {
      toast.error("Belum terhubung ke dunia.");
      return;
    }
    toast.info("Furnitur dipasang! Seret di dunia untuk memindahkannya.");
    setTab("mine");
    onSelect({ kind: "furniture", id });
  };

  const removeMemObj = async (id: string) => {
    if (!window.confirm("Hapus objek 3D ini dari dunia? Kenangan asli dan fotonya TIDAK akan terhapus.")) return;
    try {
      const res = await api.deleteMemoryObject(id);
      applyBootstrapResponse(res);
      toast.success("Objek 3D dihapus. Kenangan & medianya tetap tersimpan 💗");
      onSelect(null);
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  return (
    <div className="side-panel side-right editor-side">
      <div className="side-head">
        <span>🛠️ Editor Rumah</span>
        <button className="btn btn-ghost btn-icon btn-xs" onClick={onClose} aria-label="Tutup editor"><X size={16} /></button>
      </div>
      <div className="side-body col">
        <div className="notice notice-pink small">
          Seret furnitur atau objek kenangan di dunia untuk memindahkan posisinya. Klik objek untuk memilih, lalu atur warna/rotasi/ukuran di sini. Tarik latar untuk memutar kamera.
        </div>

        {selFurniture ? (
          <div className="card card-pad" style={{ padding: "0.75rem", borderRadius: 18 }}>
            <div className="row-between mb-1">
              <span className="strong small">🛋️ {selFurniture.name}</span>
              <span className="badge badge-lav tiny">{ZONE_LABEL[selFurniture.room] || selFurniture.room}</span>
            </div>
            <div className="row" style={{ gap: "0.35rem" }}>
              <button className="btn btn-secondary btn-xs" disabled={!canEdit} onClick={() => send("furniture:update", { id: selFurniture.id, rotation: selFurniture.rotation - Math.PI / 8 })}><RotateCcw size={14} /> Putar</button>
              <button className="btn btn-secondary btn-xs" disabled={!canEdit} onClick={() => send("furniture:update", { id: selFurniture.id, rotation: selFurniture.rotation + Math.PI / 8 })}><RotateCw size={14} /> Putar</button>
              <button className="btn btn-danger btn-xs" disabled={!canEdit} onClick={() => { send("furniture:update", { id: selFurniture.id, placed: false }); onSelect(null); }}><Undo2 size={14} /> Angkat ke Gudang</button>
            </div>
            {(() => {
              const cat = FURNITURE_BY_ID[selFurniture.catalogId];
              if (!cat || cat.palette.length <= 1) return null;
              return (
                <div className="row mt-2" style={{ gap: "0.4rem" }}>
                  <span className="tiny muted strong">Warna:</span>
                  {cat.palette.map((c) => (
                    <button
                      key={c}
                      className={`swatch ${selFurniture.color.toLowerCase() === c.toLowerCase() ? "swatch-active" : ""}`}
                      style={{ background: c, width: 26, height: 26 }}
                      onClick={() => send("furniture:update", { id: selFurniture.id, color: c })}
                      aria-label={`Warna ${c}`}
                    />
                  ))}
                </div>
              );
            })()}
          </div>
        ) : null}

        {selMemObj ? (
          <div className="card card-pad" style={{ padding: "0.75rem", borderRadius: 18 }}>
            <div className="row-between mb-1">
              <span className="strong small">{MEMORY_OBJECT_MAP[selMemObj.objectType]?.emoji} {selMemObj.label || MEMORY_OBJECT_MAP[selMemObj.objectType]?.label}</span>
              <span className="badge badge-cream tiny">{selMemObj.zone === "garden" ? "Memory Garden" : "Memory Room"}</span>
            </div>
            <label className="field">
              <span className="label">Label objek</span>
              <input
                className="input input-sm"
                value={labelDraft}
                maxLength={48}
                onChange={(e) => setLabelDraft(e.target.value)}
                onBlur={() => { if (labelDraft.trim() && labelDraft !== selMemObj.label) send("memory_object:update", { id: selMemObj.id, label: labelDraft.trim() }); }}
              />
            </label>
            <div className="row mt-2" style={{ gap: "0.35rem" }}>
              <button className="btn btn-secondary btn-xs" disabled={!canEdit} onClick={() => send("memory_object:update", { id: selMemObj.id, rotation: selMemObj.rotation - Math.PI / 8 })}><RotateCcw size={14} /> Putar</button>
              <button className="btn btn-secondary btn-xs" disabled={!canEdit} onClick={() => send("memory_object:update", { id: selMemObj.id, rotation: selMemObj.rotation + Math.PI / 8 })}><RotateCw size={14} /> Putar</button>
            </div>
            <label className="field mt-2">
              <span className="label">Ukuran · {Math.round(selMemObj.scale * 100)}%</span>
              <input
                type="range"
                min={0.6}
                max={1.8}
                step={0.05}
                value={selMemObj.scale}
                onChange={(e) => send("memory_object:update", { id: selMemObj.id, scale: Number(e.target.value) })}
                style={{ accentColor: "#e98fae" }}
              />
            </label>
            <button className="btn btn-danger btn-xs mt-1" onClick={() => removeMemObj(selMemObj.id)}>
              <Trash2 size={14} /> Hapus Objek 3D (kenangan tetap aman)
            </button>
          </div>
        ) : null}

        <div className="tabs">
          <button className={`tab ${tab === "mine" ? "tab-active" : ""}`} onClick={() => setTab("mine")}>Furnitur Saya ({allFurniture.length})</button>
          <button className={`tab ${tab === "buy" ? "tab-active" : ""}`} onClick={() => setTab("buy")}>🛍️ Katalog</button>
        </div>

        {tab === "mine" ? (
          <div className="col" style={{ gap: "0.5rem" }}>
            <div className="label">Belum terpasang ({unplaced.length})</div>
            {unplaced.length === 0 ? (
              <div className="tiny muted">Semua furnitur sudah terpasang. Beli yang baru di tab Katalog!</div>
            ) : (
              unplaced.map((f, i) => (
                <div key={f.id} className="inv-row" style={{ padding: "0.5rem 0.6rem" }}>
                  <div className="inv-ico">📦</div>
                  <div className="grow">
                    <div className="strong small">{f.name}</div>
                    <div className="tiny muted">{ZONE_LABEL[f.room] || f.room} · warna {f.color}</div>
                  </div>
                  <button className="btn btn-soft btn-xs" disabled={!canEdit} onClick={() => place(f.id, f.room, i)}><Move size={13} /> Pasang</button>
                </div>
              ))
            )}

            <div className="label mt-1">Terpasang ({placed.length})</div>
            {placed.length === 0 ? (
              <div className="tiny muted">Belum ada furnitur terpasang. Pilih dari daftar di atas lalu tekan Pasang.</div>
            ) : (
              placed.map((f) => (
                <button
                  key={f.id}
                  className="inv-row"
                  style={{ padding: "0.5rem 0.6rem", border: selected?.id === f.id ? "2px solid #f4b6c8" : "2px solid transparent", textAlign: "left", cursor: "pointer" }}
                  onClick={() => onSelect({ kind: "furniture", id: f.id })}
                >
                  <div className="inv-ico" style={{ background: f.color }} />
                  <div className="grow">
                    <div className="strong small">{f.name}</div>
                    <div className="tiny muted">{ZONE_LABEL[f.room] || f.room} · ({f.x.toFixed(1)}, {f.z.toFixed(1)})</div>
                  </div>
                  <span className="badge badge-white tiny">Pilih</span>
                </button>
              ))
            )}
            {Object.keys(snapshot.memoryObjects).length > 0 ? (
              <>
                <div className="label mt-1">Objek Kenangan 3D</div>
                {Object.values(snapshot.memoryObjects).map((o) => (
                  <button
                    key={o.id}
                    className="inv-row"
                    style={{ padding: "0.5rem 0.6rem", border: selected?.id === o.id ? "2px solid #c7b2ec" : "2px solid transparent", textAlign: "left", cursor: "pointer" }}
                    onClick={() => onSelect({ kind: "memoryObject", id: o.id })}
                  >
                    <div className="inv-ico">{MEMORY_OBJECT_MAP[o.objectType]?.emoji || "💗"}</div>
                    <div className="grow">
                      <div className="strong small">{o.label}</div>
                      <div className="tiny muted">{MEMORY_OBJECT_MAP[o.objectType]?.label} · {o.zone === "garden" ? "Memory Garden" : "Memory Room"}</div>
                    </div>
                    <span className="badge badge-white tiny">Atur</span>
                  </button>
                ))}
              </>
            ) : null}
          </div>
        ) : (
          <div className="col" style={{ gap: "0.5rem" }}>
            <div className="row-between">
              <span className="coin-pill"><Coins size={14} /> {formatCoins(coins)}</span>
              <select className="select input-sm" style={{ width: "auto" }} value={roomFilter} onChange={(e) => setRoomFilter(e.target.value)} aria-label="Filter ruangan">
                <option value="all">Semua ruangan</option>
                {ZONES.map((z) => (
                  <option key={z.id} value={z.id}>{z.label}</option>
                ))}
              </select>
            </div>
            <div className="catalog-grid">
              {catalog.map((c) => {
                const owned = allFurniture.filter((f) => f.catalogId === c.id).length;
                const affordable = coins >= c.price;
                return (
                  <button key={c.id} className="catalog-item" disabled={!canEdit || !affordable || owned >= 12} onClick={() => buy(c.id)} title={c.description}>
                    <span className="ci-name">{c.name}</span>
                    <span className="ci-meta">{ZONE_LABEL[c.roomHint] || c.roomHint} · milik {owned}</span>
                    <span className="row" style={{ gap: 4, marginTop: 2 }}>
                      <span className="badge badge-cream tiny"><Coins size={11} /> {c.price}</span>
                      <span className="badge badge-pink tiny" style={{ background: c.defaultColor, color: "#6b4b58" }}>{c.size}×</span>
                    </span>
                  </button>
                );
              })}
            </div>
            <div className="tiny muted">
              <ShoppingBag size={12} style={{ verticalAlign: "-2px" }} /> Pembelian memakai koin bersama dan langsung tersinkron ke pasanganmu. Setelah dibeli, buka tab “Furnitur Saya” lalu tekan Pasang.
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
