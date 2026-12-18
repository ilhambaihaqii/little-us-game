import { CheckCircle2, Info, XCircle } from "lucide-react";
import { useToastStore } from "../stores/toastStore";

export function Toasts() {
  const toasts = useToastStore((s) => s.toasts);
  if (toasts.length === 0) return null;
  return (
    <div className="toasts" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className={`toast toast-${t.kind}`}>
          {t.kind === "success" ? <CheckCircle2 size={17} /> : t.kind === "error" ? <XCircle size={17} /> : <Info size={17} />}
          <span className="break">{t.message}</span>
        </div>
      ))}
    </div>
  );
}
