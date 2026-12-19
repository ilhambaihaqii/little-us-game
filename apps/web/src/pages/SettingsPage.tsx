import { useEffect, useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { Check, Copy, LogOut, LoaderCircle, RefreshCw, Save, ShieldCheck, UserRound } from "lucide-react";
import {
  DEFAULT_WORLD,
  GAME_TAGLINE,
  PASTEL_COLORS,
  WEATHER_OPTIONS,
  WORLD_THEMES,
  formatDateId,
} from "@little-us/shared";
import type { WorldConfig } from "@little-us/types";
import { useAuthStore, applyBootstrapResponse } from "../stores/authStore";
import { api, errorMessage } from "../services/api";
import { toast } from "../stores/toastStore";
import { Avatar, ErrorNote, PageHead } from "../components/ui";
import { QUALITY_OPTIONS, clearGraphicsQuality, getStoredQuality, resolveGraphicsQuality, setGraphicsQuality, type GraphicsQuality } from "../game/quality";

const AVATAR_COLORS = ["#F4B6C8", "#C7B2EC", "#A8D8C0", "#F7D08A", "#9CC7E8", "#F5A9A0", "#B8A1E3", "#F29BB8", "#8FCBE8", "#F4CE7A"];
const GARDEN_STYLES: { value: WorldConfig["gardenStyle"]; label: string; desc: string }[] = [
  { value: "classic", label: "Klasik", desc: "Rapi dengan pagar putih dan bunga berjajar." },
  { value: "wild", label: "Liar", desc: "Bebas seperti padang rumput dengan banyak bunga." },
  { value: "zen", label: "Zen", desc: "Tenang dan minimalis dengan nuansa hijau lembut." },
];

export function SettingsPage() {
  const bootstrap = useAuthStore((s) => s.bootstrap)!;
  const logout = useAuthStore((s) => s.logout);
  const refresh = useAuthStore((s) => s.refresh);
  const navigate = useNavigate();
  const { profile, couple, members, world } = bootstrap;
  const membership = members.find((m) => m.userId === profile.id);
  const canRegenerate = Boolean(couple && membership?.role === "owner" && members.length < 2);

  // Profile
  const [displayName, setDisplayName] = useState(profile.displayName);
  const [avatarColor, setAvatarColor] = useState(profile.avatarColor || AVATAR_COLORS[0]);
  const [profileBusy, setProfileBusy] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);

  // Couple
  const [coupleName, setCoupleName] = useState(couple?.name || "");
  const [anniversary, setAnniversary] = useState(couple?.anniversaryDate || "");
  const [togetherSince, setTogetherSince] = useState(couple?.togetherSince || "");
  const [coupleBusy, setCoupleBusy] = useState(false);
  const [coupleError, setCoupleError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  // World
  const [wName, setWName] = useState(world?.name || DEFAULT_WORLD.name);
  const [theme, setTheme] = useState<WorldConfig["theme"]>(world?.theme || DEFAULT_WORLD.theme);
  const [weather, setWeather] = useState<WorldConfig["weather"]>(world?.weather || DEFAULT_WORLD.weather);
  const [gardenStyle, setGardenStyle] = useState<WorldConfig["gardenStyle"]>(world?.gardenStyle || DEFAULT_WORLD.gardenStyle);
  const [floorColor, setFloorColor] = useState(world?.floorColor || DEFAULT_WORLD.floorColor);
  const [wallColor, setWallColor] = useState(world?.wallColor || DEFAULT_WORLD.wallColor);
  const [worldBusy, setWorldBusy] = useState(false);
  const [worldError, setWorldError] = useState<string | null>(null);
  const [quality, setQualityState] = useState<GraphicsQuality>(() => resolveGraphicsQuality());
  const [qualityCustom, setQualityCustom] = useState<boolean>(() => getStoredQuality() !== null);

  useEffect(() => {
    setDisplayName(profile.displayName);
    setAvatarColor(profile.avatarColor || AVATAR_COLORS[0]);
  }, [profile.displayName, profile.avatarColor]);

  useEffect(() => {
    setCoupleName(couple?.name || "");
    setAnniversary(couple?.anniversaryDate || "");
    setTogetherSince(couple?.togetherSince || "");
  }, [couple?.name, couple?.anniversaryDate, couple?.togetherSince]);

  useEffect(() => {
    setWName(world?.name || DEFAULT_WORLD.name);
    setTheme(world?.theme || DEFAULT_WORLD.theme);
    setWeather(world?.weather || DEFAULT_WORLD.weather);
    setGardenStyle(world?.gardenStyle || DEFAULT_WORLD.gardenStyle);
    setFloorColor(world?.floorColor || DEFAULT_WORLD.floorColor);
    setWallColor(world?.wallColor || DEFAULT_WORLD.wallColor);
  }, [world?.name, world?.theme, world?.weather, world?.gardenStyle, world?.floorColor, world?.wallColor]);

  const saveProfile = async (e: FormEvent) => {
    e.preventDefault();
    setProfileError(null);
    const n = displayName.trim();
    if (n.length < 2) return setProfileError("Nama panggilan minimal 2 karakter.");
    setProfileBusy(true);
    try {
      const res = await api.updateProfile({ displayName: n, avatarColor });
      applyBootstrapResponse(res);
      toast.success("Profil diperbarui ✨");
    } catch (err) {
      setProfileError(errorMessage(err));
    } finally {
      setProfileBusy(false);
    }
  };

  const saveCouple = async (e: FormEvent) => {
    e.preventDefault();
    if (!couple) return;
    setCoupleError(null);
    if (coupleName.trim().length < 2) return setCoupleError("Nama dunia minimal 2 karakter.");
    setCoupleBusy(true);
    try {
      const res = await api.updateCouple({
        name: coupleName.trim(),
        anniversaryDate: anniversary || null,
        togetherSince: togetherSince || null,
      });
      applyBootstrapResponse(res);
      toast.success("Pengaturan dunia diperbarui 💗");
    } catch (err) {
      setCoupleError(errorMessage(err));
    } finally {
      setCoupleBusy(false);
    }
  };

  const saveWorld = async (e: FormEvent) => {
    e.preventDefault();
    if (!couple) return;
    setWorldError(null);
    if (wName.trim().length < 2) return setWorldError("Nama dunia 3D minimal 2 karakter.");
    setWorldBusy(true);
    try {
      const res = await api.updateWorld({
        name: wName.trim(),
        theme,
        weather,
        gardenStyle,
        floorColor,
        wallColor,
      });
      applyBootstrapResponse(res);
      toast.success("Tampilan dunia 3D diperbarui! Perubahan langsung tampil di dunia berdua 🎨");
    } catch (err) {
      setWorldError(errorMessage(err));
    } finally {
      setWorldBusy(false);
    }
  };

  const copyInvite = async () => {
    if (!couple) return;
    try {
      await navigator.clipboard.writeText(couple.inviteCode);
      setCopied(true);
      toast.success("Kode undangan disalin!");
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      toast.info(`Kode undangan kalian: ${couple.inviteCode}`);
    }
  };

  const regenerate = async () => {
    if (!window.confirm("Buat kode undangan baru? Kode lama tidak bisa dipakai lagi.")) return;
    setCoupleBusy(true);
    try {
      await api.regenerateInvite();
      await refresh();
      toast.success("Kode undangan baru sudah dibuat.");
    } catch (err) {
      setCoupleError(errorMessage(err));
    } finally {
      setCoupleBusy(false);
    }
  };

  return (
    <div>
      <PageHead
        eyebrow="Settings"
        title="Pengaturan"
        desc="Atur profil, nama dunia kalian, tanggal spesial, serta tema dan cuaca dunia 3D. Beberapa pengaturan hanya tersedia setelah kalian punya dunia bersama."
      />

      <div className="settings-grid">
        {/* Profile */}
        <form className="card card-pad col" onSubmit={saveProfile}>
          <h3 style={{ margin: 0 }}><UserRound size={18} style={{ verticalAlign: "-3px" }} /> Profil Kamu</h3>
          <div className="row" style={{ gap: "0.7rem" }}>
            <Avatar name={displayName || profile.displayName} color={avatarColor} size="lg" />
            <div className="grow">
              <label className="field">
                <span className="label">Nama panggilan</span>
                <input className="input" value={displayName} maxLength={24} onChange={(e) => setDisplayName(e.target.value)} required />
              </label>
            </div>
          </div>
          <div className="field">
            <span className="label">Warna avatar</span>
            <div className="swatch-row">
              {AVATAR_COLORS.map((c) => (
                <button key={c} type="button" className={`swatch ${avatarColor.toLowerCase() === c.toLowerCase() ? "swatch-active" : ""}`} style={{ background: c }} onClick={() => setAvatarColor(c)} aria-label={`Warna avatar ${c}`} />
              ))}
            </div>
          </div>
          <div className="tiny muted">Email: <strong>{profile.email}</strong> · Bergabung {formatDateId(profile.createdAt)}</div>
          <ErrorNote message={profileError} />
          <button className="btn btn-primary" type="submit" disabled={profileBusy}>
            {profileBusy ? <LoaderCircle className="spin" size={16} /> : <Save size={16} />} Simpan Profil
          </button>
        </form>

        {/* Couple */}
        {couple ? (
          <form className="card card-pad col" onSubmit={saveCouple}>
            <h3 style={{ margin: 0 }}>💗 Dunia Kalian</h3>
            <label className="field">
              <span className="label">Nama dunia</span>
              <input className="input" value={coupleName} maxLength={32} onChange={(e) => setCoupleName(e.target.value)} required />
            </label>
            <div className="form-grid">
              <label className="field">
                <span className="label">Tanggal anniversary</span>
                <input className="input" type="date" value={anniversary} onChange={(e) => setAnniversary(e.target.value)} />
              </label>
              <label className="field">
                <span className="label">Bersama sejak</span>
                <input className="input" type="date" value={togetherSince} onChange={(e) => setTogetherSince(e.target.value)} />
              </label>
            </div>
            <div className="tiny muted">Tanggal anniversary & “bersama sejak” dipakai untuk menghitung hari kebersamaan dan pengingat tahunan di Dashboard.</div>

            <div className="field">
              <span className="label">Kode undangan</span>
              <div className="row" style={{ gap: "0.45rem", flexWrap: "wrap" }}>
                <span className="invite-code">{couple.inviteCode}</span>
                <button type="button" className="btn btn-soft btn-sm" onClick={() => void copyInvite()}>
                  {copied ? <Check size={15} /> : <Copy size={15} />} {copied ? "Disalin" : "Salin"}
                </button>
                {canRegenerate ? (
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => void regenerate()} disabled={coupleBusy} title="Buat kode undangan baru">
                    <RefreshCw size={14} className={coupleBusy ? "spin" : ""} /> Acak ulang
                  </button>
                ) : null}
              </div>
              <div className="tiny muted">
                {members.length >= 2
                  ? "Kalian sudah berdua di dunia ini — kode undangan tidak diperlukan lagi."
                  : canRegenerate
                    ? "Bagikan kode ini ke pasanganmu. Ia bisa bergabung lewat menu “Gabung dengan Kode” di Dashboard-nya."
                    : "Hanya pembuat dunia yang bisa membuat ulang kode undangan."}
              </div>
            </div>

            <ErrorNote message={coupleError} />
            <button className="btn btn-primary" type="submit" disabled={coupleBusy}>
              {coupleBusy ? <LoaderCircle className="spin" size={16} /> : <Save size={16} />} Simpan Pengaturan Dunia
            </button>
          </form>
        ) : (
          <div className="card card-pad col">
            <h3 style={{ margin: 0 }}>💗 Dunia Kalian</h3>
            <p className="muted small">Kamu belum punya dunia bersama. Buat dunia baru atau gabung dengan kode undangan pasangan di Dashboard.</p>
          </div>
        )}

        {/* World appearance */}
        {couple ? (
          <form className="card card-pad col" onSubmit={saveWorld} style={{ gridColumn: "1 / -1" }}>
            <h3 style={{ margin: 0 }}>🎨 Tampilan Dunia 3D</h3>
            <p className="muted small" style={{ margin: 0 }}>Perubahan tema, cuaca, warna lantai & dinding, dan gaya taman langsung diterapkan di dunia 3D kalian berdua secara real-time.</p>
            <div className="form-grid">
              <label className="field">
                <span className="label">Nama dunia 3D</span>
                <input className="input" value={wName} maxLength={32} onChange={(e) => setWName(e.target.value)} required />
              </label>
              <div className="field">
                <span className="label">Tema suasana</span>
                <div className="choice-row">
                  {WORLD_THEMES.map((t) => (
                    <button key={t.value} type="button" className={`choice ${theme === t.value ? "choice-active" : ""}`} onClick={() => setTheme(t.value)}>
                      <span style={{ width: 12, height: 12, borderRadius: "50%", background: t.accent, display: "inline-block", marginRight: 5, verticalAlign: "-1px" }} />
                      {t.label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="field">
                <span className="label">Cuaca & partikel langit</span>
                <div className="choice-row">
                  {WEATHER_OPTIONS.map((w) => (
                    <button key={w.value} type="button" className={`choice ${weather === w.value ? "choice-active" : ""}`} onClick={() => setWeather(w.value)}>
                      {w.label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="field">
                <span className="label">Gaya taman</span>
                <div className="choice-row">
                  {GARDEN_STYLES.map((g) => (
                    <button key={g.value} type="button" className={`choice ${gardenStyle === g.value ? "choice-active" : ""}`} onClick={() => setGardenStyle(g.value)} title={g.desc}>
                      {g.label}
                    </button>
                  ))}
                </div>
                <div className="tiny muted">{GARDEN_STYLES.find((g) => g.value === gardenStyle)?.desc}</div>
              </div>
              <div className="field">
                <span className="label">Warna lantai · {floorColor}</span>
                <div className="swatch-row">
                  {PASTEL_COLORS.map((c) => (
                    <button key={c} type="button" className={`swatch ${floorColor.toLowerCase() === c.toLowerCase() ? "swatch-active" : ""}`} style={{ background: c }} onClick={() => setFloorColor(c)} aria-label={`Warna lantai ${c}`} />
                  ))}
                </div>
              </div>
              <div className="field">
                <span className="label">Warna dinding · {wallColor}</span>
                <div className="swatch-row">
                  {PASTEL_COLORS.map((c) => (
                    <button key={c} type="button" className={`swatch ${wallColor.toLowerCase() === c.toLowerCase() ? "swatch-active" : ""}`} style={{ background: c }} onClick={() => setWallColor(c)} aria-label={`Warna dinding ${c}`} />
                  ))}
                </div>
              </div>
            </div>
            <ErrorNote message={worldError} />
            <div className="row" style={{ justifyContent: "flex-end" }}>
              <button className="btn btn-primary" type="submit" disabled={worldBusy}>
                {worldBusy ? <LoaderCircle className="spin" size={16} /> : <Save size={16} />} Simpan Tampilan Dunia
              </button>
            </div>
          </form>
        ) : null}

        {/* Graphics quality (local device setting) */}
        <div className="card card-pad col" style={{ gridColumn: "1 / -1" }}>
          <h3 style={{ margin: 0 }}>🖥️ Kualitas Grafis 3D <span className="tiny muted" style={{ fontWeight: 500 }}>· tersimpan di perangkat ini</span></h3>
          <p className="muted small" style={{ margin: 0 }}>Pilih sesuai kemampuan perangkatmu. Perubahan langsung diterapkan ke dunia 3D tanpa perlu memuat ulang. Mode otomatis memilih berdasarkan perangkat (ponsel / RAM kecil → Rendah, laptop menengah → Sedang, PC kuat → Tinggi).</p>
          <div className="choice-row">
            {QUALITY_OPTIONS.map((q) => (
              <button key={q.value} type="button" className={`choice ${quality === q.value ? "choice-active" : ""}`} title={q.desc} onClick={() => { setGraphicsQuality(q.value); setQualityState(q.value); setQualityCustom(true); toast.success(`Kualitas grafis: ${q.label}`); }}>
                {q.label}
              </button>
            ))}
            {qualityCustom ? (
              <button type="button" className="choice" onClick={() => { clearGraphicsQuality(); const q = resolveGraphicsQuality(); setQualityState(q); setQualityCustom(false); toast.info("Kualitas grafis kembali ke mode otomatis."); }}>
                Otomatis
              </button>
            ) : null}
          </div>
          <div className="tiny muted">{QUALITY_OPTIONS.find((q) => q.value === quality)?.desc}{qualityCustom ? "" : " (Mode otomatis)"}</div>
        </div>

        {/* About & logout */}
        <div className="card card-pad col" style={{ gridColumn: "1 / -1" }}>
          <h3 style={{ margin: 0 }}><ShieldCheck size={18} style={{ verticalAlign: "-3px" }} /> Tentang Little Us &amp; Privasi</h3>
          <div className="small muted col" style={{ gap: "0.35rem" }}>
            <div>💗 <strong>Little Us</strong> — {GAME_TAGLINE} Dunia kecil untuk berdua: rumah 3D, hewan peliharaan, mini games, kenangan, dan koleksi hadiah nyata.</div>
            <div>🔐 Data kalian hanya bisa diakses oleh dua anggota dunia: setiap permintaan REST dan realtime diverifikasi keanggotaan couple di server. Media (foto/video/voice note) disimpan privat dan hanya bisa diakses lewat tautan bertanda tangan yang kedaluwarsa.</div>
            <div>💾 Versi lokal ini menyimpan data di server Little Us (SQLite + penyimpanan privat). Skema Supabase + Row Level Security + Storage privat tersedia di folder <code>supabase/</code> untuk deployment produksi.</div>
            <div>🧸 Dunia & karakter 3D dibangun secara prosedural dengan Three.js (tanpa aset eksternal) agar ringan di perangkat kelas menengah dan browser Android. Pipeline untuk memuat model GLB/GLTF ber-rig (beserta animasi skeletal) sudah disiapkan di <code>src/game/assets/</code>; selama belum ada file model berlisensi yang ditambahkan, animasi yang tampil adalah animasi prosedural (bukan skeletal).</div>
          </div>
          <div className="divider" />
          <div className="row-between" style={{ flexWrap: "wrap", gap: "0.6rem" }}>
            <div className="tiny muted">Masuk sebagai <strong>{profile.displayName}</strong> ({profile.email})</div>
            <button className="btn btn-danger" onClick={() => { logout(); navigate("/"); }}>
              <LogOut size={16} /> Keluar dari Akun
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
