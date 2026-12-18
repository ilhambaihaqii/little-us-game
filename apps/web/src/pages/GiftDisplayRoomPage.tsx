import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ExternalLink, LoaderCircle, MapPin, Trash2, Undo2 } from "lucide-react";
import type { Gift, GiftPlacement, RoomZone } from "@little-us/types";
import { ZONE_LABEL } from "@little-us/shared";
import { useAuthStore, applyBootstrapResponse } from "../stores/authStore";
import { api, errorMessage } from "../services/api";
import { toast } from "../stores/toastStore";
import { ThreePreview } from "../components/ThreePreview";
import { EmptyState, PageHead } from "../components/ui";
import { catalogForGift, categoryForGift, emojiForGift, giftPreviewFor } from "../components/gifts/giftUtils";

interface PlacedEntry {
  placement: GiftPlacement;
  gift: Gift;
}

const ROOM_ORDER: RoomZone[] = ["memory_room", "living", "bedroom", "kitchen", "bathroom", "garden"];

export function GiftDisplayRoomPage() {
  const bootstrap = useAuthStore((s) => s.bootstrap)!;
  const { gifts, giftCatalog } = bootstrap;
  const [busy, setBusy] = useState<string | null>(null);

  const entries = useMemo<PlacedEntry[]>(() => {
    const list: PlacedEntry[] = [];
    for (const gift of gifts) {
      if (categoryForGift(gift, giftCatalog) !== "display") continue;
      for (const placement of gift.placements) list.push({ placement, gift });
    }
    return list.sort((a, b) => (ROOM_ORDER.indexOf(a.placement.room) - ROOM_ORDER.indexOf(b.placement.room)) || a.placement.createdAt.localeCompare(b.placement.createdAt));
  }, [gifts, giftCatalog]);

  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  useEffect(() => {
    if (selectedKey && !entries.some((e) => e.placement.id === selectedKey)) setSelectedKey(entries[0]?.placement.id ?? null);
    if (!selectedKey && entries.length > 0) setSelectedKey(entries[0].placement.id);
  }, [entries, selectedKey]);
  const selected = entries.find((e) => e.placement.id === selectedKey) || null;

  const previewContent = useMemo(() => (selected ? giftPreviewFor(selected.gift, giftCatalog) : null), [selected?.gift.id, selected?.gift.customization, giftCatalog]); // eslint-disable-line react-hooks/exhaustive-deps

  const grouped = useMemo(() => {
    const map = new Map<RoomZone, PlacedEntry[]>();
    for (const e of entries) {
      const room = (e.placement.room === "balcony" ? "living" : e.placement.room) as RoomZone;
      if (!map.has(room)) map.set(room, []);
      map.get(room)!.push(e);
    }
    return ROOM_ORDER.filter((r) => map.has(r)).map((r) => ({ room: r, items: map.get(r)! }));
  }, [entries]);

  const removePlacement = async (entry: PlacedEntry) => {
    const ok = window.confirm(
      `Lepas pajangan "${entry.gift.name}" dari ${entry.placement.room === "memory_room" ? "Gift Display Room" : ZONE_LABEL[entry.placement.room]}?\n\nHadiah, foto, kustomisasi, dan ceritanya TETAP tersimpan di Gift Collection.`,
    );
    if (!ok) return;
    setBusy(entry.placement.id);
    try {
      const res = await api.removeGiftPlacement(entry.gift.id, entry.placement.id);
      applyBootstrapResponse(res);
      toast.success("Pajangan dilepas. Hadiah & fotonya tetap aman di koleksi 💝");
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(null);
    }
  };

  const displayCount = gifts.filter((g) => categoryForGift(g, giftCatalog) === "display").length;

  return (
    <div>
      <PageHead
        eyebrow="Gift Display Room"
        title="Ruang Pajangan Hadiah"
        desc="Semua hadiah display yang sedang dipajang di dunia kalian — terutama di Gift Display Room (Memory Room, sisi kanan rumah). Dari sini kamu bisa melihat detail, melepas pajangan, atau membuka dunianya langsung."
        actions={
          <>
            <Link to="/gifts" className="btn btn-secondary btn-sm">🎁 Gift Collection</Link>
            <Link to="/world?focus=memory_room" className="btn btn-primary btn-sm"><ExternalLink size={14} /> Buka di Dunia 3D</Link>
          </>
        }
      />

      <div className="notice notice-pink small mb-2">
        💡 <strong>Kepemilikan terpisah dari pajangan.</strong> Melepas pajangan hanya menghapus objek 3D dari ruangan/taman. Hadiah asli di koleksi, foto, kustomisasi, dan riwayatnya tidak ikut terhapus. Untuk memajang hadiah lain, buka detail hadiah di Gift Collection lalu pilih “Pajang di Dunia”.
      </div>

      {entries.length === 0 ? (
        <EmptyState emoji="🖼️" title="Belum ada hadiah yang dipajang">
          <p style={{ margin: "0 0 0.9rem" }}>
            {displayCount === 0
              ? "Koleksi kalian belum punya hadiah display. Tambahkan boneka teddy, buket bunga, atau kotak hadiah dulu, lalu pajang di ruangan ini."
              : "Hadiah display kalian belum dipajang. Buka Gift Collection, pilih hadiah, lalu tekan “Pajang” untuk menempatkannya di Gift Display Room atau ruangan lain."}
          </p>
          <div className="row" style={{ justifyContent: "center" }}>
            <Link to="/gifts" className="btn btn-primary">Buka Gift Collection</Link>
            <Link to="/gifts/catalog" className="btn btn-lav">Lihat Katalog Model</Link>
          </div>
        </EmptyState>
      ) : (
        <div className="creator-layout" style={{ gridTemplateColumns: "minmax(0, 1fr) minmax(0, 360px)" }}>
          <div className="col" style={{ gap: "1rem" }}>
            {grouped.map((group) => (
              <div key={group.room}>
                <div className="row-between mb-1">
                  <h3 style={{ margin: 0 }}>
                    {group.room === "memory_room" ? "🖼️ Gift Display Room (Memory Room)" : group.room === "garden" ? "🌳 Taman" : `🏠 ${ZONE_LABEL[group.room]}`}
                    <span className="badge badge-lav" style={{ marginLeft: 8 }}>{group.items.length} pajangan</span>
                  </h3>
                </div>
                <div className="col" style={{ gap: "0.55rem" }}>
                  {group.items.map((entry) => {
                    const { gift, placement } = entry;
                    const cat = catalogForGift(gift, giftCatalog);
                    const emoji = emojiForGift(gift, giftCatalog);
                    const cover = gift.assets[0];
                    const active = selected?.placement.id === placement.id;
                    return (
                      <div
                        key={placement.id}
                        className="object-row"
                        style={{ cursor: "pointer", border: active ? "2px solid #f4b6c8" : "2px solid transparent", background: active ? "#fff7fa" : undefined }}
                        onClick={() => setSelectedKey(placement.id)}
                      >
                        {cover ? (
                          <img src={cover.url} alt={gift.name} className="object-photo" />
                        ) : (
                          <span className="object-ico" style={{ background: `${gift.customization.color}55`, fontSize: "1.4rem" }}>{emoji}</span>
                        )}
                        <div className="grow" style={{ minWidth: 0 }}>
                          <div className="strong">{gift.name}</div>
                          <div className="tiny muted">{cat.name} · {cat.description.slice(0, 60)}…</div>
                          <div className="tiny faint">
                            <MapPin size={11} style={{ verticalAlign: "-1px" }} /> X {placement.x.toFixed(1)} · Z {placement.z.toFixed(1)} · rotasi {Math.round((placement.rotation * 180) / Math.PI)}° · dipajang {placement.createdAt.slice(0, 10)}
                          </div>
                        </div>
                        <div className="row" style={{ gap: "0.3rem", flexWrap: "wrap", justifyContent: "flex-end" }} onClick={(e) => e.stopPropagation()}>
                          <Link to={`/gifts/${gift.id}`} className="btn btn-soft btn-xs"><ExternalLink size={13} /> Lihat Hadiah</Link>
                          <button className="btn btn-danger btn-xs" disabled={busy !== null} onClick={() => void removePlacement(entry)} title="Hanya pajangan 3D yang dilepas">
                            {busy === placement.id ? <LoaderCircle className="spin" size={13} /> : <Undo2 size={13} />} Lepas Pajangan
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>

          <div>
            {selected ? (
              <div className="card card-pad col" style={{ gap: "0.6rem", position: "sticky", top: "1rem" }}>
                <div className="preview" style={{ height: 290, borderRadius: 20 }}>
                  <ThreePreview content={previewContent} autoRotate hint="Pratinjau hadiah yang dipajang" />
                </div>
                <div>
                  <div className="strong" style={{ fontSize: "1.08rem" }}>{emojiForGift(selected.gift, giftCatalog)} {selected.gift.name}</div>
                  <div className="tiny muted">
                    {catalogForGift(selected.gift, giftCatalog).name} · {selected.placement.room === "memory_room" ? "Gift Display Room" : ZONE_LABEL[selected.placement.room]}
                  </div>
                </div>
                {selected.gift.message ? <div className="quote-box tiny">“{selected.gift.message}”</div> : null}
                <div className="row" style={{ gap: "0.4rem", flexWrap: "wrap" }}>
                  <Link to={`/gifts/${selected.gift.id}`} className="btn btn-primary btn-sm grow"><ExternalLink size={14} /> Lihat Detail Hadiah</Link>
                  <Link to={`/gifts/customize/${selected.gift.id}`} className="btn btn-secondary btn-sm">Kustomisasi</Link>
                </div>
                <button className="btn btn-danger btn-sm" disabled={busy !== null} onClick={() => void removePlacement(selected)}>
                  {busy === selected.placement.id ? <LoaderCircle className="spin" size={15} /> : <Trash2 size={15} />} Lepas Pajangan Ini
                </button>
                <div className="tiny muted">
                  Melepas pajangan tidak menghapus hadiah. Kamu bisa memajangnya lagi kapan saja dari halaman detail hadiah atau Gift Collection.
                </div>
                <Link to="/world?focus=memory_room" className="btn btn-lav btn-sm"><ExternalLink size={14} /> Lihat di Dunia 3D</Link>
              </div>
            ) : null}
          </div>
        </div>
      )}
    </div>
  );
}
