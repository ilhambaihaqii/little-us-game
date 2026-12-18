import { Link } from "react-router-dom";
import { ArrowUpRight, PencilRuler, Sparkles } from "lucide-react";
import type { RoomZone } from "@little-us/types";
import { FURNITURE_BY_ID, WEATHER_OPTIONS, WORLD_THEMES, ZONES, ZONE_LABEL, formatCoins } from "@little-us/shared";
import { useAuthStore } from "../stores/authStore";
import { PageHead } from "../components/ui";

const ROOM_EMOJI: Record<RoomZone, string> = {
  living: "🛋️",
  bedroom: "🛏️",
  kitchen: "🍳",
  bathroom: "🛁",
  balcony: "🌅",
  garden: "🌳",
  memory_room: "🖼️",
};

const ROOM_DESC: Record<RoomZone, string> = {
  living: "Ruang utama tempat kalian bersantai, ngobrol, dan menyambut pasangan.",
  bedroom: "Kamar tidur yang hangat dengan tempat tidur dan lampu lembut.",
  kitchen: "Dapur mungil untuk memasak bersama dan membuat cokelat panas.",
  bathroom: "Kamar mandi bersih dengan bak rendam dan cermin bulat.",
  balcony: "Balkon kecil berpagar untuk menikmati udara pagi.",
  garden: "Taman luas dengan kolam ikan, enam petak kebun, dan Memory Garden.",
  memory_room: "Ruangan khusus untuk memajang kenangan dan koleksi hadiah kalian.",
};

export function SharedHomePage() {
  const bootstrap = useAuthStore((s) => s.bootstrap)!;
  const { furniture, couple, world, pets, memories, gifts, memoryObjects } = bootstrap;
  const theme = WORLD_THEMES.find((t) => t.value === world?.theme) || WORLD_THEMES[0];
  const weather = WEATHER_OPTIONS.find((w) => w.value === world?.weather) || WEATHER_OPTIONS[0];
  const placed = furniture.filter((f) => f.placed);
  const unplaced = furniture.filter((f) => !f.placed);

  return (
    <div>
      <PageHead
        eyebrow="Shared Home"
        title={couple?.name || "Rumah Kalian"}
        desc="Rumah kalian berdua — enam ruangan di dalam rumah plus balkon dan taman. Semua furnitur, warna, dan dekorasi tersinkron real-time dengan pasanganmu."
        actions={
          <>
            <Link to="/editor" className="btn btn-primary"><PencilRuler size={16} /> Buka House Editor</Link>
            <Link to="/world" className="btn btn-lav"><Sparkles size={16} /> Jelajahi Dunia 3D</Link>
          </>
        }
      />

      <div className="card card-pad mb-2" style={{ background: `linear-gradient(135deg, ${theme.sky} 0%, #fff8fb 65%)` }}>
        <div className="row-between" style={{ flexWrap: "wrap", gap: "0.8rem" }}>
          <div>
            <div className="eyebrow">Suasana dunia</div>
            <h3 style={{ margin: "0.1rem 0 0.25rem" }}>{world?.name || "Little Us Cottage"}</h3>
            <div className="row small" style={{ gap: "0.4rem", flexWrap: "wrap" }}>
              <span className="badge badge-white">{theme.emoji} Tema {theme.label}</span>
              <span className="badge badge-white">{weather.emoji} Cuaca {weather.label}</span>
              <span className="badge badge-white">🌿 Taman {world?.gardenStyle === "wild" ? "liar" : world?.gardenStyle === "zen" ? "zen" : "klasik"}</span>
              <span className="badge badge-cream">🪙 {formatCoins(couple?.coins ?? 0)} koin bersama</span>
            </div>
          </div>
          <div className="row" style={{ gap: "0.4rem", flexWrap: "wrap" }}>
            <span className="swatch" style={{ background: world?.wallColor || "#FFF8F2", width: 30, height: 30 }} title="Warna dinding" />
            <span className="swatch" style={{ background: world?.floorColor || "#FBE8EF", width: 30, height: 30 }} title="Warna lantai" />
            <Link to="/settings" className="btn btn-secondary btn-sm">Ubah Tema &amp; Cuaca</Link>
          </div>
        </div>
      </div>

      <div className="stat-grid mb-2">
        <div className="stat-card">
          <div className="stat-ico" style={{ background: "var(--pink)" }}>🛋️</div>
          <div className="stat-val">{placed.length}</div>
          <div className="stat-lbl">Furnitur terpasang · {unplaced.length} di gudang · {furniture.length} total</div>
        </div>
        <div className="stat-card">
          <div className="stat-ico" style={{ background: "var(--lav)" }}>🖼️</div>
          <div className="stat-val">{memoryObjects.length}</div>
          <div className="stat-lbl">Objek kenangan 3D di Memory Garden &amp; Memory Room</div>
        </div>
        <div className="stat-card">
          <div className="stat-ico" style={{ background: "var(--mint)" }}>🎁</div>
          <div className="stat-val">{gifts.reduce((n, g) => n + g.placements.length, 0)}</div>
          <div className="stat-lbl">Pajangan hadiah · {gifts.length} hadiah di koleksi</div>
        </div>
        <div className="stat-card">
          <div className="stat-ico" style={{ background: "var(--cream)" }}>🐾</div>
          <div className="stat-val">{pets.length}</div>
          <div className="stat-lbl">Hewan peliharaan · {memories.length} kenangan tersimpan</div>
        </div>
      </div>

      <h2 style={{ marginBottom: "0.2rem" }}>Ruangan di Rumah Kalian</h2>
      <p className="muted small" style={{ marginTop: 0 }}>Klik ruangan untuk membuka House Editor, atau jelajahi langsung di Dunia 3D.</p>
      <div className="room-grid mb-2">
        {ZONES.map((z) => {
          const items = placed.filter((f) => f.room === z.id);
          return (
            <div key={z.id} className="room-card">
              <div className="room-top">
                <span className="room-emoji">{ROOM_EMOJI[z.id]}</span>
                <div className="grow" style={{ minWidth: 0 }}>
                  <div className="strong">{z.label}</div>
                  <div className="tiny muted">{items.length} furnitur terpasang</div>
                </div>
              </div>
              <p className="small muted" style={{ margin: "0.35rem 0 0.5rem" }}>{ROOM_DESC[z.id]}</p>
              <div className="row" style={{ gap: "0.3rem", flexWrap: "wrap", marginBottom: "0.55rem" }}>
                {items.length === 0 ? (
                  <span className="tiny faint">Belum ada furnitur di ruangan ini.</span>
                ) : (
                  items.slice(0, 6).map((f) => (
                    <span key={f.id} className="badge badge-white tiny" title={f.name}>{f.name}</span>
                  ))
                )}
                {items.length > 6 ? <span className="badge badge-cream tiny">+{items.length - 6} lagi</span> : null}
              </div>
              <div className="row" style={{ gap: "0.35rem", marginTop: "auto" }}>
                <Link to="/editor" className="btn btn-secondary btn-xs"><PencilRuler size={13} /> Tata Ruangan</Link>
                <Link to="/world" className="btn btn-ghost btn-xs">Lihat di Dunia <ArrowUpRight size={13} /></Link>
              </div>
            </div>
          );
        })}
      </div>

      <div className="two-col">
        <div className="card card-pad">
          <h3>🖼️ Memory Room</h3>
          <p className="muted small">
            Ruangan di sisi kanan rumah (dekat dapur) untuk memajang bingkai foto kenangan dan hadiah display. Semua kenangan tetap aman walau objek 3D-nya dilepas.
          </p>
          <div className="row" style={{ gap: "0.4rem", flexWrap: "wrap" }}>
            <Link to="/memories/room" className="btn btn-lav btn-sm">Kelola Memory Room</Link>
            <Link to="/gifts/display" className="btn btn-soft btn-sm">Gift Display Room</Link>
          </div>
        </div>
        <div className="card card-pad">
          <h3>🌳 Taman &amp; Balkon</h3>
          <p className="muted small">
            Di taman ada kolam ikan untuk Fishing Together, enam petak untuk Garden Together, ayunan, dan Memory Garden. Balkon kecil di depan ruang tengah menghadap taman.
          </p>
          <div className="row" style={{ gap: "0.4rem", flexWrap: "wrap" }}>
            <Link to="/memories/garden" className="btn btn-mint btn-sm">Kelola Memory Garden</Link>
            <Link to="/minigames" className="btn btn-soft btn-sm">Main Mini Games</Link>
          </div>
        </div>
      </div>

      {placed.length > 0 ? (
        <div className="card card-pad mt-2">
          <div className="label mb-1">Daftar Furnitur Terpasang per Ruangan</div>
          <div className="col">
            {ZONES.map((z) => {
              const items = placed.filter((f) => f.room === z.id);
              if (items.length === 0) return null;
              return (
                <div key={z.id} className="inv-row" style={{ alignItems: "flex-start", flexWrap: "wrap" }}>
                  <div className="inv-ico">{ROOM_EMOJI[z.id]}</div>
                  <div className="grow" style={{ minWidth: 180 }}>
                    <div className="strong small">{z.label} · {items.length} item</div>
                    <div className="tiny muted">
                      {items.map((f) => `${FURNITURE_BY_ID[f.catalogId]?.name || f.name}${f.color ? "" : ""}`).join(" · ")}
                    </div>
                  </div>
                  <span className="badge badge-white tiny">zona {ZONE_LABEL[z.id]}</span>
                </div>
              );
            })}
          </div>
        </div>
      ) : null}
    </div>
  );
}
