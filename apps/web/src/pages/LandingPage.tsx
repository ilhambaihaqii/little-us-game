import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowRight, Heart, Sparkles } from "lucide-react";
import { ThreePreview, type PreviewContent } from "../components/ThreePreview";
import { couplePreviewContent } from "../game/previews";
import { GAME_TAGLINE } from "@little-us/shared";
import { useAuthStore } from "../stores/authStore";

const FEATURES = [
  { emoji: "🏡", title: "Rumah Impian Berdua", desc: "Living room, kamar, dapur, kamar mandi, balkon, dan taman — semua bisa ditata dan diwarnai ulang bersama.", bg: "var(--pink)" },
  { emoji: "👩‍❤️‍👨", title: "Dunia 3D Real-time", desc: "Karakter chibi kalian bergerak bersama, melambai, berpelukan, menari, dan jalan bergandengan di dunia yang sama.", bg: "var(--lav)" },
  { emoji: "🐾", title: "Hewan Peliharaan", desc: "Adopsi kucing, anjing, atau kelinci. Beri makan, ajak bermain, dan mereka akan setia menemanimu.", bg: "var(--mint)" },
  { emoji: "🎣", title: "3 Mini Games Seru", desc: "Fishing Together di kolam, Memory Match berdua, dan berkebun bunga di Garden Together.", bg: "#DCEEFB" },
  { emoji: "📸", title: "Kenangan yang Hidup", desc: "Simpan foto, video, dan voice note. Ubah jadi pohon, air mancur, atau bangku di Memory Garden.", bg: "var(--cream)" },
  { emoji: "🎁", title: "Koleksi Hadiah Nyata", desc: "Catat setiap hadiah lengkap dengan foto & model 3D. Pajang di rumah atau pakai sebagai aksesori.", bg: "#FDE2EC" },
];

const STEPS = [
  { n: 1, title: "Buat akun & dunia", desc: "Daftar gratis, lalu buat dunia kecil kalian dan bagikan kode undangan." },
  { n: 2, title: "Ajak pasanganmu", desc: "Pasangan memasukkan kode undangan — kalian langsung terhubung di dunia yang sama." },
  { n: 3, title: "Rancang karakter & rumah", desc: "Pilih penampilan, beli furnitur dengan koin bersama, dan tata ruangannya." },
  { n: 4, title: "Kumpulkan kenangan", desc: "Main mini games, rawat hewan, simpan momen, dan rayakan setiap tanggal spesial." },
];

export function LandingPage() {
  const [content, setContent] = useState<PreviewContent | null>(null);
  const status = useAuthStore((s) => s.status);
  const navigate = useNavigate();

  useEffect(() => {
    setContent(couplePreviewContent());
  }, []);

  const start = () => navigate(status === "ready" ? "/dashboard" : "/register");

  return (
    <div className="landing">
      <header className="landing-nav">
        <Link to="/" className="brand" style={{ padding: 0 }}>
          <span className="brand-mark">💗</span>
          <span>
            <span className="brand-name">Little Us</span>
            <br />
            <span className="brand-sub">{GAME_TAGLINE}</span>
          </span>
        </Link>
        <div className="row">
          {status === "ready" ? (
            <button className="btn btn-primary" onClick={() => navigate("/dashboard")}>Buka Dunia Kami <ArrowRight size={16} /></button>
          ) : (
            <>
              <Link to="/login" className="btn btn-ghost">Masuk</Link>
              <Link to="/register" className="btn btn-primary">Mulai Gratis</Link>
            </>
          )}
        </div>
      </header>

      <section className="hero">
        <div>
          <div className="eyebrow"><Sparkles size={13} style={{ display: "inline", marginRight: 4 }} /> Cozy couple life-sim · 3D online</div>
          <h1>Dunia kecil, dibuat <em>untuk berdua.</em></h1>
          <p className="lead">
            Little Us adalah tempat kalian membangun rumah, merawat hewan lucu, bermain bersama, dan menyimpan setiap kenangan — walaupun sedang berjauhan.
          </p>
          <div className="row" style={{ gap: "0.6rem" }}>
            <button className="btn btn-primary btn-lg" onClick={start}>
              {status === "ready" ? "Lanjutkan Cerita Kami" : "Mulai Cerita Kalian"} <Heart size={18} />
            </button>
            <Link to="/login" className="btn btn-secondary btn-lg">Masuk ke Dunia</Link>
          </div>
          <div className="row tiny muted" style={{ marginTop: "0.9rem", gap: "1rem", fontWeight: 700 }}>
            <span>💻 Desktop & 📱 Android</span>
            <span>🎮 Real-time berdua</span>
            <span>🆓 Gratis dicoba</span>
          </div>
        </div>
        <div className="hero-stage">
          <ThreePreview content={content} autoRotate hint="Seret untuk memutar ✨" />
          <div className="hero-float" style={{ top: "0.9rem", left: "0.9rem" }}>💗 Ilham &amp; Biyaa</div>
          <div className="hero-float" style={{ bottom: "0.9rem", right: "0.9rem", animationDelay: "1.2s" }}>🏡 Rumah kami di Little Us</div>
        </div>
      </section>

      <section className="feature-grid">
        {FEATURES.map((f) => (
          <div key={f.title} className="feature-card">
            <div className="feature-ico" style={{ background: f.bg }}>{f.emoji}</div>
            <h3>{f.title}</h3>
            <p className="muted small" style={{ margin: 0 }}>{f.desc}</p>
          </div>
        ))}
      </section>

      <section className="section-wrap">
        <div className="center mb-3">
          <div className="eyebrow">Cara bermain</div>
          <h2>Empat langkah kecil menuju dunia kalian</h2>
        </div>
        <div className="steps">
          {STEPS.map((s) => (
            <div key={s.n} className="step">
              <div className="step-num">{s.n}</div>
              <h3>{s.title}</h3>
              <p className="muted small" style={{ margin: 0 }}>{s.desc}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="cta-band">
        <div style={{ fontSize: "2.4rem", marginBottom: "0.3rem" }}>💌</div>
        <h2 style={{ marginBottom: "0.5rem" }}>Siap membuat dunia kecil kalian?</h2>
        <p className="muted" style={{ maxWidth: 520, margin: "0 auto 1.1rem" }}>
          Cukup satu akun untuk mulai, lalu bagikan kode undangan ke pasanganmu. Kalian akan bertemu di halaman yang sama.
        </p>
        <button className="btn btn-primary btn-lg" onClick={start}>Mulai Sekarang <ArrowRight size={18} /></button>
      </section>

      <footer className="landing-foot">
        Little Us · {GAME_TAGLINE} · Dibuat dengan penuh cinta 💗
      </footer>
    </div>
  );
}
