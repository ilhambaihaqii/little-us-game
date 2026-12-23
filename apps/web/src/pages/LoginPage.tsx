import { useEffect, useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { ArrowRight, LoaderCircle } from "lucide-react";
import { ThreePreview, type PreviewContent } from "../components/ThreePreview";
import { couplePreviewContent } from "../game/previews";
import { ErrorNote } from "../components/ui";
import { useAuthStore } from "../stores/authStore";
import { errorMessage } from "../services/api";

export function LoginPage() {
  const [content, setContent] = useState<PreviewContent | null>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const login = useAuthStore((s) => s.login);
  const status = useAuthStore((s) => s.status);
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    setContent(couplePreviewContent());
  }, []);

  const from = (location.state as { from?: string } | null)?.from;
  const redirect = () => navigate(from && from !== "/login" ? from : "/dashboard", { replace: true });

  useEffect(() => {
    if (status === "ready") navigate(from && from !== "/login" ? from : "/dashboard", { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status]);

  const submit = async (e?: FormEvent, preset?: { email: string; password: string }, key = "form") => {
    e?.preventDefault();
    setError(null);
    const creds = preset ?? { email, password };
    if (!creds.email.trim() || !creds.password) {
      setError("Isi email dan kata sandi dulu ya.");
      return;
    }
    setBusy(key);
    try {
      await login(creds.email, creds.password);
      redirect();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="auth-wrap">
      <div className="auth-art">
        <div className="auth-stage">
          <ThreePreview content={content} autoRotate hint={false} pedestal={false} interactive={false} />
        </div>
        <Link to="/" className="brand auth-brand" style={{ padding: 0 }}>
          <span className="brand-mark">💗</span>
          <span>
            <span className="brand-name">Little Us</span>
            <br />
            <span className="brand-sub">A little world, made for two</span>
          </span>
        </Link>
        <div className="auth-quote">
          <strong>“Rumah bukan tempatnya, tapi siapa yang menunggumu di sana.”</strong>
          <div className="small muted mt-1">Masuk untuk melanjutkan cerita kecil kalian berdua. 💗</div>
        </div>
      </div>

      <div className="auth-form-wrap">
        <div className="auth-card">
          <div className="eyebrow">Selamat datang kembali</div>
          <h1 style={{ fontSize: "1.8rem" }}>Masuk ke Little Us</h1>
          <p className="muted small">Lanjutkan petualangan kalian di dunia kecil berdua.</p>

          <form onSubmit={(e) => submit(e)} className="col mt-2">
            <label className="field">
              <span className="label">Email</span>
              <input className="input" type="email" autoComplete="email" placeholder="nama@email.com" value={email} onChange={(e) => setEmail(e.target.value)} required />
            </label>
            <label className="field">
              <span className="label">Kata sandi</span>
              <input className="input" type="password" autoComplete="current-password" placeholder="••••••••" value={password} onChange={(e) => setPassword(e.target.value)} required />
            </label>
            <ErrorNote message={error} />
            <button className="btn btn-primary btn-lg btn-block" type="submit" disabled={busy !== null}>
              {busy === "form" ? <LoaderCircle className="spin" size={18} /> : null}
              Masuk <ArrowRight size={17} />
            </button>
          </form>

          <div className="demo-box mt-2">
            <div className="strong small mb-1">✨ Coba akun demo (dunia “Ilham &amp; Biyaa”)</div>
            <div className="row" style={{ gap: "0.45rem" }}>
              <button type="button" className="btn btn-soft btn-sm" disabled={busy !== null} onClick={() => submit(undefined, { email: "biyaa@littleus.app", password: "littleus123" }, "biyaa")}>
                {busy === "biyaa" ? <LoaderCircle className="spin" size={14} /> : "🌸"} Masuk sebagai Biyaa
              </button>
              <button type="button" className="btn btn-lav btn-sm" disabled={busy !== null} onClick={() => submit(undefined, { email: "ilham@littleus.app", password: "littleus123" }, "ilham")}>
                {busy === "ilham" ? <LoaderCircle className="spin" size={14} /> : "🌙"} Masuk sebagai Ilham
              </button>
            </div>
            <div className="tiny muted mt-1">
              Buka dua jendela/browser berbeda — satu Ilham, satu Biyaa — untuk mencoba mode berdua secara real-time.
            </div>
          </div>

          <div className="center small muted mt-2">
            Belum punya akun? <Link to="/register" className="link">Daftar gratis</Link>
          </div>
        </div>
      </div>
    </div>
  );
}
