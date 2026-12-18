import type { ReactNode } from "react";
import { LoaderCircle } from "lucide-react";
import { initials } from "@little-us/shared";

export function Avatar({ name, color, size = "md" }: { name: string; color?: string | null; size?: "sm" | "md" | "lg" }) {
  const cls = size === "lg" ? "avatar avatar-lg" : size === "sm" ? "avatar avatar-sm" : "avatar";
  const bg = color || "linear-gradient(135deg,#f4a6c0,#b79be6)";
  return (
    <span className={cls} style={{ background: bg }}>
      {initials(name || "?")}
    </span>
  );
}

export function LoadingBlock({ label = "Memuat...", full = false }: { label?: string; full?: boolean }) {
  return (
    <div className="empty" style={full ? { minHeight: "60vh", display: "grid", placeItems: "center" } : undefined}>
      <div>
        <LoaderCircle className="spin" size={30} style={{ color: "var(--pink-3)", margin: "0 auto 0.5rem" }} />
        <div className="muted">{label}</div>
      </div>
    </div>
  );
}

export function ErrorNote({ message }: { message?: string | null }) {
  if (!message) return null;
  return (
    <div className="error-text" role="alert" style={{ margin: "0.4rem 0" }}>
      {message}
    </div>
  );
}

export function PageHead({ eyebrow, title, desc, actions }: { eyebrow?: string; title: string; desc?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="page-head">
      <div>
        {eyebrow ? <div className="eyebrow">{eyebrow}</div> : null}
        <h1>{title}</h1>
        {desc ? <p>{desc}</p> : null}
      </div>
      {actions ? <div className="row">{actions}</div> : null}
    </div>
  );
}

export function EmptyState({ emoji, title, children }: { emoji: string; title: string; children?: ReactNode }) {
  return (
    <div className="empty card card-pad">
      <div className="big">{emoji}</div>
      <h3>{title}</h3>
      {children ? <div className="muted small">{children}</div> : null}
    </div>
  );
}

export function StatBar({ label, value, color }: { label: string; value: number; color: string }) {
  const v = Math.max(0, Math.min(100, Math.round(value)));
  return (
    <div className="stat-line">
      <span style={{ width: 64 }}>{label}</span>
      <span className="stat-track">
        <span className="stat-fill" style={{ width: `${v}%`, background: color }} />
      </span>
      <span style={{ width: 30, textAlign: "right" }}>{v}</span>
    </div>
  );
}

export function formatDateTime(iso: string | number | null | undefined): string {
  if (!iso) return "-";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "-";
  return d.toLocaleString("id-ID", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
}
