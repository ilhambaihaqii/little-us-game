export type GraphicsQuality = "low" | "medium" | "high";

export const QUALITY_STORAGE_KEY = "littleus.graphicsQuality";
export const QUALITY_EVENT = "littleus:quality";

export const QUALITY_OPTIONS: { value: GraphicsQuality; label: string; desc: string }[] = [
  { value: "low", label: "Rendah", desc: "Untuk perangkat lama / RAM kecil: tanpa bayangan, DPR 1x, partikel & rumput lebih sedikit." },
  { value: "medium", label: "Sedang", desc: "Seimbang: bayangan lembut 1024px, DPR hingga 1.5x, cocok untuk laptop kelas menengah." },
  { value: "high", label: "Tinggi", desc: "Paling indah: bayangan 2048px, DPR hingga 2x, rumput, bunga, dan partikel maksimal." },
];

function isQuality(v: unknown): v is GraphicsQuality {
  return v === "low" || v === "medium" || v === "high";
}

/** Recommended default when the user hasn't chosen yet. */
export function detectDefaultQuality(): GraphicsQuality {
  if (typeof window === "undefined" || typeof navigator === "undefined") return "medium";
  const ua = navigator.userAgent || "";
  const mobile = /Android|iPhone|iPad|iPod|Mobile/i.test(ua) || window.innerWidth < 820;
  const cores = navigator.hardwareConcurrency ?? 4;
  const mem = (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 4;
  if (mobile || cores <= 2 || mem <= 2) return "low";
  if (cores >= 8 && mem >= 8) return "high";
  return "medium";
}

export function getStoredQuality(): GraphicsQuality | null {
  try {
    const v = window.localStorage.getItem(QUALITY_STORAGE_KEY);
    return isQuality(v) ? v : null;
  } catch {
    return null;
  }
}

export function resolveGraphicsQuality(): GraphicsQuality {
  return getStoredQuality() ?? detectDefaultQuality();
}

export function setGraphicsQuality(q: GraphicsQuality): void {
  try {
    window.localStorage.setItem(QUALITY_STORAGE_KEY, q);
  } catch {
    /* private mode / storage blocked */
  }
  window.dispatchEvent(new CustomEvent(QUALITY_EVENT, { detail: q }));
}

export function clearGraphicsQuality(): void {
  try {
    window.localStorage.removeItem(QUALITY_STORAGE_KEY);
  } catch {
    /* ignore */
  }
  const q = resolveGraphicsQuality();
  window.dispatchEvent(new CustomEvent(QUALITY_EVENT, { detail: q }));
}
