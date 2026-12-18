import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowRight, LoaderCircle } from "lucide-react";
import { ThreePreview, type PreviewContent } from "../components/ThreePreview";
import { couplePreviewContent } from "../game/previews";
import { ErrorNote } from "../components/ui";
import { useAuthStore } from "../stores/authStore";
import { errorMessage } from "../services/api";

export function RegisterPage() {
  const [content, setContent] = useState<PreviewContent | null>(null);
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const register = useAuthStore((s) => s.register);
  const status = useAuthStore((s) => s.status);
  const navigate = useNavigate();

  useEffect(() => {
    setContent(couplePreviewContent());
  }, []);

  useEffect(() => {
    if (status === "ready") navigate("/dashboard", { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (displayName.trim().length < 2) return setError("Nama panggilan minimal 2 karakter.");
    if (password.length < 6) return setError("Kata sandi minimal 6 karakter.");
    if (password !== confirm) return setError("Konfirmasi kata sandi tidak cocok.");
    setBusy(true);
    try {
      await register({ displayName, email, password });
      navigate("/dashboard", { replace: true });
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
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
          <strong>“Setiap cerita besar dimulai dari langkah kecil.”</strong>
          <div className="small muted mt-1">Buat akunmu, lalu buat dunia dan undang pasanganmu. 🌷</div>
        </div>
      </div>

      <div className="auth-form-wrap">
        <div className="auth-card">
          <div className="eyebrow">Mulai perjalanan</div>
          <h1 style={{ fontSize: "1.8rem" }}>Daftar Little Us</h1>
          <p className="muted small">Gratis, cuma butuh satu menit. Setelah itu kalian bisa membuat dunia berdua.</p>

          <form onSubmit={submit} className="col mt-2">
            <label className="field">
              <span className="label">Nama panggilan</span>
              <input className="input" placeholder="Misalnya: Bunga" value={displayName} onChange={(e) => setDisplayName(e.target.value)} maxLength={24} required />
            </label>
            <label className="field">
              <span className="label">Email</span>
              <input className="input" type="email" autoComplete="email" placeholder="nama@email.com" value={email} onChange={(e) => setEmail(e.target.value)} required />
            </label>
            <div className="form-grid">
              <label className="field">
                <span className="label">Kata sandi</span>
                <input className="input" type="password" autoComplete="new-password" placeholder="Min. 6 karakter" value={password} onChange={(e) => setPassword(e.target.value)} required />
              </label>
              <label className="field">
                <span className="label">Ulangi kata sandi</span>
                <input className="input" type="password" autoComplete="new-password" placeholder="Ulangi" value={confirm} onChange={(e) => setConfirm(e.target.value)} required />
              </label>
            </div>
            <ErrorNote message={error} />
            <button className="btn btn-primary btn-lg btn-block" type="submit" disabled={busy}>
              {busy ? <LoaderCircle className="spin" size={18} /> : null}
              Buat Akun <ArrowRight size={17} />
            </button>
          </form>

          <div className="center small muted mt-2">
            Sudah punya akun? <Link to="/login" className="link">Masuk di sini</Link>
          </div>
        </div>
      </div>
    </div>
  );
}
