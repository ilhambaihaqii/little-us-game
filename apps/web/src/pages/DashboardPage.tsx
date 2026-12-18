import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { CalendarHeart, Check, Coins, Copy, Gift, Heart, Images, LoaderCircle, PawPrint, RefreshCw, Sparkles, Users } from "lucide-react";
import { daysTogether, formatCoins, formatDateId, GAME_TAGLINE } from "@little-us/shared";
import { api, errorMessage } from "../services/api";
import { applyBootstrapResponse, useAuthStore } from "../stores/authStore";
import { useWorldStore } from "../stores/worldStore";
import { toast } from "../stores/toastStore";
import { Avatar, ErrorNote, PageHead } from "../components/ui";

function NoCoupleView() {
  const bootstrap = useAuthStore((s) => s.bootstrap)!;
  const [mode, setMode] = useState<"create" | "join">("create");
  const [name, setName] = useState("");
  const [anniversary, setAnniversary] = useState("");
  const [togetherSince, setTogetherSince] = useState("");
  const [inviteCode, setInviteCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const create = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (name.trim() && name.trim().length < 2) return setError("Nama dunia minimal 2 karakter.");
    setBusy(true);
    try {
      const res = await api.createCouple({ name: name.trim() || undefined, anniversaryDate: anniversary || null, togetherSince: togetherSince || null });
      applyBootstrapResponse(res);
      toast.success("Dunia kecil kalian berhasil dibuat! Sekarang atur karakter & bagikan kode undangan 💗");
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const join = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    const code = inviteCode.trim().toUpperCase();
    if (code.length < 4) return setError("Masukkan kode undangan yang valid.");
    setBusy(true);
    try {
      const res = await api.joinCouple(code);
      applyBootstrapResponse(res);
      toast.success("Kamu bergabung ke dunia pasanganmu! 💗");
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div style={{ maxWidth: 1080, margin: "0 auto" }}>
      <div className="hero-banner">
        <div className="eyebrow">Halo, {bootstrap.profile.displayName} 👋</div>
        <h1>Selamat datang di Little Us</h1>
        <p className="muted" style={{ maxWidth: 560, margin: 0 }}>
          {GAME_TAGLINE} Buat dunia kecil kalian dulu, lalu undang pasanganmu dengan kode undangan — atau gabung kalau dia sudah membuatnya.
        </p>
      </div>

      <div className="two-col">
        <div className="card card-pad">
          <div className="tabs mb-2">
            <button className={`tab ${mode === "create" ? "tab-active" : ""}`} onClick={() => { setMode("create"); setError(null); }}>
              🏡 Buat Dunia Baru
            </button>
            <button className={`tab ${mode === "join" ? "tab-active" : ""}`} onClick={() => { setMode("join"); setError(null); }}>
              💌 Gabung dengan Kode
            </button>
          </div>

          {mode === "create" ? (
            <form onSubmit={create} className="col">
              <h3>Buat dunia kalian</h3>
              <p className="muted small">Kamu akan menjadi pemilik dunia. Nanti pasangan bisa bergabung lewat kode undangan.</p>
              <label className="field">
                <span className="label">Nama dunia (opsional)</span>
                <input className="input" placeholder="Contoh: Rumah Kecil Bunga & Senja" value={name} onChange={(e) => setName(e.target.value)} maxLength={32} />
              </label>
              <div className="form-grid">
                <label className="field">
                  <span className="label">Anniversary (opsional)</span>
                  <input className="input" type="date" value={anniversary} onChange={(e) => setAnniversary(e.target.value)} />
                </label>
                <label className="field">
                  <span className="label">Bersama sejak (opsional)</span>
                  <input className="input" type="date" value={togetherSince} onChange={(e) => setTogetherSince(e.target.value)} />
                </label>
              </div>
              <ErrorNote message={error} />
              <button className="btn btn-primary btn-lg" type="submit" disabled={busy}>
                {busy ? <LoaderCircle className="spin" size={18} /> : <Sparkles size={18} />} Buat Dunia Kami
              </button>
            </form>
          ) : (
            <form onSubmit={join} className="col">
              <h3>Gabung ke dunia pasanganmu</h3>
              <p className="muted small">Minta kode undangan 6 karakter dari pasanganmu, lalu masukkan di sini. Satu dunia hanya untuk dua orang.</p>
              <label className="field">
                <span className="label">Kode undangan</span>
                <input
                  className="input"
                  placeholder="Contoh: LOVE01"
                  value={inviteCode}
                  onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
                  maxLength={12}
                  style={{ letterSpacing: "0.2em", fontWeight: 800, textTransform: "uppercase" }}
                />
              </label>
              <ErrorNote message={error} />
              <button className="btn btn-lav btn-lg" type="submit" disabled={busy}>
                {busy ? <LoaderCircle className="spin" size={18} /> : <Heart size={18} />} Gabung ke Dunia
              </button>
            </form>
          )}
        </div>

        <div className="col">
          <div className="card card-pink card-pad">
            <h3>💡 Cara main berdua</h3>
            <ol className="small muted" style={{ paddingLeft: "1.1rem", margin: 0, display: "flex", flexDirection: "column", gap: "0.4rem" }}>
              <li>Satu orang membuat dunia → mendapat <strong>kode undangan</strong>.</li>
              <li>Pasangan mendaftar akun lalu memilih <strong>Gabung dengan Kode</strong>.</li>
              <li>Kalian berdua masuk ke <strong>Dunia 3D</strong> dari perangkat masing-masing dan langsung saling melihat!</li>
            </ol>
          </div>
          <div className="card card-mint card-pad">
            <h3>🎁 Sudah ada yang mengundangmu?</h3>
            <p className="muted small" style={{ margin: 0 }}>Masukkan kode undangan di tab “Gabung dengan Kode”. Kode tidak peka huruf besar/kecil.</p>
          </div>
        </div>
      </div>
    </div>
  );
}

export function DashboardPage() {
  const bootstrap = useAuthStore((s) => s.bootstrap)!;
  const refresh = useAuthStore((s) => s.refresh);
  const online = useWorldStore((s) => s.onlineUserIds);
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const { profile, couple, members, character, memories, gifts, pets, furniture, memoryObjects, reminders } = bootstrap;

  if (!couple) return <NoCoupleView />;

  const partner = members.find((m) => m.userId !== profile.id);
  const partnerOnline = partner ? online.includes(partner.userId) : false;
  const days = daysTogether(couple.togetherSince || couple.createdAt);
  const placedFurniture = furniture.filter((f) => f.placed).length;

  const copyInvite = async () => {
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
    setBusy(true);
    try {
      await api.regenerateInvite();
      await refresh();
      toast.success("Kode undangan baru sudah dibuat.");
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <div className="hero-banner">
        <div className="row-between" style={{ position: "relative", zIndex: 1 }}>
          <div>
            <div className="eyebrow">Halo lagi, {profile.displayName} 💗</div>
            <h1>Selamat datang di {couple.name}</h1>
            <p className="muted" style={{ margin: 0, maxWidth: 560 }}>
              {days !== null ? `Kalian sudah bersama selama ${days.toLocaleString("id-ID")} hari. ` : ""}
              {partner ? (partnerOnline ? "Pasanganmu sedang online di dunia sekarang ✨" : "Pasanganmu sedang offline, tapi dunianya selalu menunggu.") : "Dunia ini masih menunggu pasanganmu. Bagikan kode undangan di bawah ya!"}
            </p>
          </div>
          <div className="row">
            <Link to="/world" className="btn btn-primary btn-lg"><Sparkles size={18} /> Masuk Dunia 3D</Link>
          </div>
        </div>
      </div>

      <div className="stat-grid">
        <div className="stat-card">
          <div className="stat-ico" style={{ background: "var(--pink)" }}>💞</div>
          <div className="stat-val">{days !== null ? `${days.toLocaleString("id-ID")} hari` : "-"}</div>
          <div className="stat-lbl">Kebersamaan sejak {formatDateId(couple.togetherSince || couple.createdAt)}</div>
        </div>
        <div className="stat-card">
          <div className="stat-ico" style={{ background: "var(--cream)" }}><Coins size={20} /></div>
          <div className="stat-val">{formatCoins(couple.coins)}</div>
          <div className="stat-lbl">Koin bersama</div>
        </div>
        <div className="stat-card">
          <div className="stat-ico" style={{ background: "var(--lav)" }}><Images size={20} /></div>
          <div className="stat-val">{memories.length}</div>
          <div className="stat-lbl">Kenangan tersimpan · {memoryObjects.length} objek 3D</div>
        </div>
        <div className="stat-card">
          <div className="stat-ico" style={{ background: "var(--mint)" }}><Gift size={20} /></div>
          <div className="stat-val">{gifts.length}</div>
          <div className="stat-lbl">Hadiah di koleksi</div>
        </div>
      </div>

      <div className="two-col mb-2">
        <div className="col">
          <div className="card card-pad">
            <div className="row-between mb-1">
              <h3 style={{ margin: 0 }}><Users size={18} style={{ verticalAlign: "-3px" }} /> Penghuni Dunia</h3>
              <span className="badge badge-lav">{members.length}/2 anggota</span>
            </div>
            {members.map((m) => {
              const isMe = m.userId === profile.id;
              const on = online.includes(m.userId);
              return (
                <div key={m.userId} className="member-row">
                  <Avatar name={m.displayName || "?"} color={m.avatarColor} />
                  <div className="grow">
                    <div className="strong">{m.displayName || "Anggota"} {isMe ? <span className="badge badge-cream">Kamu</span> : null}</div>
                    <div className="tiny muted">{m.role === "owner" ? "Pembuat dunia" : "Pasangan"} · {m.displayName ? m.email : ""}</div>
                  </div>
                  <span className={`badge ${on ? "badge-mint" : "badge-white"}`}>
                    <span className={`online-dot ${on ? "on" : ""}`} /> {on ? "Online" : "Offline"}
                  </span>
                </div>
              );
            })}

            {!partner ? (
              <div className="demo-box mt-2">
                <div className="strong small mb-1">💌 Undang pasanganmu ke dunia ini</div>
                <div className="row">
                  <span className="invite-code">{couple.inviteCode}</span>
                  <button className="btn btn-soft btn-sm" onClick={copyInvite}>{copied ? <Check size={15} /> : <Copy size={15} />} {copied ? "Disalin" : "Salin kode"}</button>
                  {members[0]?.role === "owner" && members[0]?.userId === profile.id ? (
                    <button className="btn btn-ghost btn-sm" onClick={regenerate} disabled={busy} title="Buat kode baru">
                      <RefreshCw size={14} className={busy ? "spin" : ""} /> Acak ulang
                    </button>
                  ) : null}
                </div>
                <div className="tiny muted mt-1">Pasangan cukup mendaftar, lalu memasukkan kode ini di menu “Gabung dengan Kode”.</div>
              </div>
            ) : (
              <div className="notice notice-mint mt-2">
                Kalian berdua sudah terhubung! Buka <Link to="/world" className="link">Dunia 3D</Link> di dua perangkat untuk bertemu langsung. 💗
              </div>
            )}
          </div>

          <div className="card card-pad">
            <div className="row-between mb-1">
              <h3 style={{ margin: 0 }}><CalendarHeart size={18} style={{ verticalAlign: "-3px" }} /> Pengingat &amp; Tanggal Spesial</h3>
              <Link to="/memories" className="btn btn-ghost btn-sm">Lihat kenangan</Link>
            </div>
            {reminders.length === 0 ? (
              <div className="muted small">Belum ada pengingat. Tambahkan tanggal anniversary di <Link to="/settings" className="link">Settings</Link> atau simpan kenangan bertanggal khusus.</div>
            ) : (
              <div className="reminder-list">
                {reminders.slice(0, 6).map((r) => (
                  <div key={r.id} className="reminder-item">
                    <div className="reminder-emoji">{r.emoji || "💗"}</div>
                    <div className="grow">
                      <div className="strong small">{r.title}</div>
                      <div className="tiny muted">
                        {formatDateId(r.date)}
                        {r.years && r.years > 0 ? ` · ${r.kind === "anniversary" ? `ke-${r.years}` : `${r.years} tahun lalu`}` : ""}
                      </div>
                    </div>
                    <span className={`badge ${r.daysUntil === 0 ? "badge-danger" : r.daysUntil <= 14 ? "badge-cream" : "badge-lav"}`}>
                      {r.daysUntil === 0 ? "Hari ini! 🎉" : `${r.daysUntil} hari lagi`}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="col">
          <div className="card card-pad">
            <h3>Akses Cepat</h3>
            <div className="quick-grid mt-1">
              <Link to="/character" className="quick-tile card-pink"><span className="q-emoji">🧑‍🎨</span>Character Creator<span className="tiny muted">{(character?.name || "Karakter")} · ganti gaya</span></Link>
              <Link to="/home" className="quick-tile card-lav"><span className="q-emoji">🏡</span>Shared Home<span className="tiny muted">{placedFurniture} furnitur terpasang</span></Link>
              <Link to="/minigames" className="quick-tile" style={{ background: "#e6f3fc" }}><span className="q-emoji">🎮</span>Mini Games<span className="tiny muted">Mancing · Match · Berkebun</span></Link>
              <Link to="/memories" className="quick-tile card-cream"><span className="q-emoji">📸</span>Memories<span className="tiny muted">{memories.length} kenangan</span></Link>
              <Link to="/gifts" className="quick-tile card-mint"><span className="q-emoji">🎁</span>Gift Collection<span className="tiny muted">{gifts.length} hadiah</span></Link>
              <Link to="/pets" className="quick-tile" style={{ background: "#fff4ec" }}><span className="q-emoji">🐾</span>Pet Collection<span className="tiny muted">{pets.length} hewan peliharaan</span></Link>
            </div>
          </div>

          <div className="card card-pad">
            <h3>💗 Ringkasan Rumah</h3>
            <div className="col mt-1">
              <div className="inv-row">
                <div className="inv-ico">🏠</div>
                <div className="grow"><div className="strong small">{couple.name}</div><div className="tiny muted">Bersama sejak {formatDateId(couple.togetherSince || couple.createdAt)}</div></div>
              </div>
              <div className="inv-row">
                <div className="inv-ico">🐾</div>
                <div className="grow"><div className="strong small">{pets.length} hewan peliharaan</div><div className="tiny muted">{pets.map((p) => p.name).join(", ") || "Belum ada — adopsi di Pet Collection"}</div></div>
              </div>
              <div className="inv-row">
                <div className="inv-ico">🎁</div>
                <div className="grow"><div className="strong small">{gifts.length} hadiah</div><div className="tiny muted">{gifts.filter((g) => g.equipment).length} sedang dipakai · {gifts.reduce((n, g) => n + g.placements.length, 0)} dipajang</div></div>
              </div>
              {bootstrap.world ? (
                <div className="inv-row">
                  <div className="inv-ico">🎨</div>
                  <div className="grow"><div className="strong small">{bootstrap.world.name}</div><div className="tiny muted">Tema {bootstrap.world.theme} · cuaca {bootstrap.world.weather}</div></div>
                </div>
              ) : null}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
