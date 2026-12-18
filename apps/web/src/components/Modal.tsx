import { useEffect, type ReactNode } from "react";
import { X } from "lucide-react";

export function Modal({
  open,
  onClose,
  title,
  children,
  wide,
  hideClose,
}: {
  open: boolean;
  onClose: () => void;
  title?: ReactNode;
  children: ReactNode;
  wide?: boolean;
  hideClose?: boolean;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="modal-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className={`modal-card ${wide ? "modal-wide" : ""}`} role="dialog" aria-modal="true">
        {!hideClose ? (
          <button className="btn btn-ghost btn-icon btn-sm modal-close" onClick={onClose} aria-label="Tutup">
            <X size={18} />
          </button>
        ) : null}
        {title ? <h2 style={{ paddingRight: hideClose ? 0 : 32 }}>{title}</h2> : null}
        {children}
      </div>
    </div>
  );
}
