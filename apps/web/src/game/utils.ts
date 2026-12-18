import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

// ── Materials (cached & shared across models to keep draw state tiny) ────────
export interface MatOpts {
  rough?: number;
  metal?: number;
  emissive?: string;
  emissiveIntensity?: number;
  transparent?: boolean;
  opacity?: number;
  basic?: boolean;
  side?: THREE.Side;
  depthWrite?: boolean;
}

const materialCache = new Map<string, THREE.Material>();

export function mat(color: string, opts: MatOpts = {}): THREE.Material {
  const key = `${color}|${opts.rough ?? ""}|${opts.metal ?? ""}|${opts.emissive ?? ""}|${opts.emissiveIntensity ?? ""}|${opts.transparent ? 1 : 0}|${opts.opacity ?? ""}|${opts.basic ? 1 : 0}|${opts.side ?? ""}|${opts.depthWrite === false ? 0 : 1}`;
  const cached = materialCache.get(key);
  if (cached) return cached;
  let m: THREE.Material;
  if (opts.basic) {
    m = new THREE.MeshBasicMaterial({
      color,
      transparent: Boolean(opts.transparent),
      opacity: opts.opacity ?? 1,
      side: opts.side ?? THREE.FrontSide,
      depthWrite: opts.depthWrite !== false,
      toneMapped: false,
    });
  } else {
    m = new THREE.MeshStandardMaterial({
      color,
      roughness: opts.rough ?? 0.82,
      metalness: opts.metal ?? 0.05,
      emissive: opts.emissive ?? "#000000",
      emissiveIntensity: opts.emissiveIntensity ?? (opts.emissive ? 1 : 0),
      transparent: Boolean(opts.transparent),
      opacity: opts.opacity ?? 1,
      side: opts.side ?? THREE.FrontSide,
      depthWrite: opts.depthWrite !== false,
    });
  }
  materialCache.set(key, m);
  return m;
}

// ── Geometry helpers ─────────────────────────────────────────────────────────
export function box(w: number, h: number, d: number, color: string, opts: MatOpts = {}): THREE.Mesh {
  return new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(color, opts));
}

export function rbox(w: number, h: number, d: number, radius: number, color: string, opts: MatOpts = {}): THREE.Mesh {
  const r = Math.max(0.005, Math.min(radius, w / 2 - 0.001, h / 2 - 0.001, d / 2 - 0.001));
  return new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 2, r), mat(color, opts));
}

export function sph(r: number, color: string, opts: MatOpts & { ws?: number; hs?: number } = {}): THREE.Mesh {
  const g = new THREE.SphereGeometry(r, opts.ws ?? 16, opts.hs ?? 12);
  return new THREE.Mesh(g, mat(color, opts));
}

export function cyl(rt: number, rb: number, h: number, color: string, opts: MatOpts & { seg?: number; open?: boolean } = {}): THREE.Mesh {
  const g = new THREE.CylinderGeometry(rt, rb, h, opts.seg ?? 18, 1, opts.open ?? false);
  return new THREE.Mesh(g, mat(color, opts));
}

export function capsule(r: number, len: number, color: string, opts: MatOpts & { cap?: number; rad?: number } = {}): THREE.Mesh {
  const g = new THREE.CapsuleGeometry(r, len, opts.cap ?? 4, opts.rad ?? 10);
  return new THREE.Mesh(g, mat(color, opts));
}

export function cone(r: number, h: number, color: string, opts: MatOpts & { seg?: number } = {}): THREE.Mesh {
  const g = new THREE.ConeGeometry(r, h, opts.seg ?? 18);
  return new THREE.Mesh(g, mat(color, opts));
}

export function torus(r: number, tube: number, color: string, opts: MatOpts & { arc?: number; rs?: number; ts?: number } = {}): THREE.Mesh {
  const g = new THREE.TorusGeometry(r, tube, opts.rs ?? 8, opts.ts ?? 22, opts.arc ?? Math.PI * 2);
  return new THREE.Mesh(g, mat(color, opts));
}

export function plane(w: number, h: number, color: string, opts: MatOpts = {}): THREE.Mesh {
  const g = new THREE.PlaneGeometry(w, h);
  const m = mat(color, opts);
  const mesh = new THREE.Mesh(g, m);
  // Double sided planes are handy for photos/signs viewed from both sides.
  if (opts.side === undefined) mesh.material = mat(color, { ...opts, side: THREE.DoubleSide });
  return mesh;
}

export function heartGeometry(size: number, depth = 0.14): THREE.ExtrudeGeometry {
  const k = size / 2.3;
  const s = new THREE.Shape();
  s.moveTo(0, 0.35 * k);
  s.bezierCurveTo(0, 0.35 * k, -0.5 * k, 0.92 * k, -0.92 * k, 0.36 * k);
  s.bezierCurveTo(-1.42 * k, -0.24 * k, -0.46 * k, -0.76 * k, 0, -1.16 * k);
  s.bezierCurveTo(0.46 * k, -0.76 * k, 1.42 * k, -0.24 * k, 0.92 * k, 0.36 * k);
  s.bezierCurveTo(0.5 * k, 0.92 * k, 0, 0.35 * k, 0, 0.35 * k);
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelThickness: depth * 0.35, bevelSize: depth * 0.3, bevelSegments: 2, curveSegments: 10 });
  g.translate(0, 0.1 * k, -depth / 2);
  return g;
}

export function heartMesh(size: number, color: string, depth = 0.14, opts: MatOpts = {}): THREE.Mesh {
  return new THREE.Mesh(heartGeometry(size, depth), mat(color, opts));
}

export function starGeometry(size: number, depth = 0.1): THREE.ExtrudeGeometry {
  const outer = size / 2;
  const inner = outer * 0.45;
  const s = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? outer : inner;
    const a = (Math.PI / 5) * i - Math.PI / 2;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) s.moveTo(x, y);
    else s.lineTo(x, y);
  }
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelThickness: depth * 0.3, bevelSize: depth * 0.25, bevelSegments: 1 });
  g.translate(0, 0, -depth / 2);
  return g;
}

export function starMesh(size: number, color: string, depth = 0.1, opts: MatOpts = {}): THREE.Mesh {
  return new THREE.Mesh(starGeometry(size, depth), mat(color, opts));
}

/** position + euler rotation in one call */
export function at<T extends THREE.Object3D>(obj: T, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0): T {
  obj.position.set(x, y, z);
  obj.rotation.set(rx, ry, rz);
  return obj;
}

export function rot<T extends THREE.Object3D>(obj: T, rx: number, ry: number, rz: number): T {
  obj.rotation.set(rx, ry, rz);
  return obj;
}

export function setShadows(root: THREE.Object3D, cast = true, receive = true): void {
  root.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) {
      o.castShadow = cast;
      o.receiveShadow = receive;
    }
  });
}

/** Dispose geometries and any per-instance (own) materials/textures. Cached shared materials stay. */
export function disposeTree(root: THREE.Object3D | null | undefined): void {
  if (!root) return;
  root.traverse((o: any) => {
    if (o.geometry && typeof o.geometry.dispose === "function") o.geometry.dispose();
    const mats: any[] = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
    for (const m of mats) {
      if (m?.userData?.own) {
        if (m.map && typeof m.map.dispose === "function") m.map.dispose();
        if (typeof m.dispose === "function") m.dispose();
      }
    }
  });
}

// ── Colors ───────────────────────────────────────────────────────────────────
export function hexToRgb(hex: string): [number, number, number] {
  const h = String(hex || "#ffffff").replace("#", "");
  const full = h.length === 3 ? h.split("").map((c) => c + c).join("") : h.padEnd(6, "f").slice(0, 6);
  const n = parseInt(full, 16);
  if (Number.isNaN(n)) return [255, 255, 255];
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function rgbToHex(r: number, g: number, b: number): string {
  const c = (v: number) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0");
  return `#${c(r)}${c(g)}${c(b)}`;
}

export function mix(hex: string, target: [number, number, number], amount: number): string {
  const [r, g, b] = hexToRgb(hex);
  return rgbToHex(r + (target[0] - r) * amount, g + (target[1] - g) * amount, b + (target[2] - b) * amount);
}

export const lighten = (hex: string, amount: number) => mix(hex, [255, 255, 255], amount);
export const darken = (hex: string, amount: number) => mix(hex, [40, 28, 40], amount);

export function luminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex);
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
}

// ── Text sprites ─────────────────────────────────────────────────────────────
export interface LabelOpts {
  fontSize?: number;
  color?: string;
  bg?: string;
  border?: string;
  bold?: boolean;
  paddingX?: number;
  paddingY?: number;
  worldHeight?: number;
  weight?: number;
}

const LABEL_FONT = '"Nunito", "Segoe UI", system-ui, "Segoe UI Emoji", "Apple Color Emoji", "Noto Color Emoji", sans-serif';

export function makeLabelSprite(text: string, opts: LabelOpts = {}): THREE.Sprite {
  const fontSize = opts.fontSize ?? 44;
  const weight = opts.weight ?? (opts.bold === false ? 600 : 800);
  const padX = opts.paddingX ?? Math.round(fontSize * 0.45);
  const padY = opts.paddingY ?? Math.round(fontSize * 0.26);
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d")!;
  const font = `${weight} ${fontSize}px ${LABEL_FONT}`;
  ctx.font = font;
  const lines = String(text).split("\n");
  const textW = Math.max(...lines.map((l) => ctx.measureText(l).width), 10);
  const lineH = Math.round(fontSize * 1.22);
  canvas.width = Math.ceil(textW + padX * 2);
  canvas.height = Math.ceil(lineH * lines.length + padY * 2);
  ctx.font = font;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  if (opts.bg !== "transparent" && opts.bg !== "") {
    const r = Math.min(canvas.height / 2, 26);
    ctx.fillStyle = opts.bg ?? "rgba(255,255,255,0.88)";
    ctx.beginPath();
    const w = canvas.width;
    const h = canvas.height;
    if (typeof (ctx as any).roundRect === "function") {
      (ctx as any).roundRect(0, 0, w, h, r);
    } else {
      ctx.rect(0, 0, w, h);
    }
    ctx.fill();
    if (opts.border) {
      ctx.lineWidth = Math.max(2, fontSize * 0.08);
      ctx.strokeStyle = opts.border;
      ctx.stroke();
    }
  }
  ctx.fillStyle = opts.color ?? "#5A4452";
  lines.forEach((line, i) => {
    ctx.fillText(line, canvas.width / 2, padY + lineH * (i + 0.5) + 1);
  });
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  const material = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false });
  material.userData.own = true;
  const sprite = new THREE.Sprite(material);
  const worldHeight = opts.worldHeight ?? 0.42;
  sprite.scale.set((worldHeight * canvas.width) / canvas.height, worldHeight, 1);
  sprite.raycast = () => undefined;
  sprite.renderOrder = 5;
  return sprite;
}

export function roundedRectPath(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

// ── Textures ─────────────────────────────────────────────────────────────────
const textureCache = new Map<string, { tex: THREE.Texture; loaded: boolean }>();

/** Load an image texture once per URL (used for photos in frames and previews). */
export function loadPhotoTexture(url: string | null | undefined, onLoad?: () => void): THREE.Texture | null {
  if (!url) return null;
  const cached = textureCache.get(url);
  if (cached) return cached.tex;
  const tex = new THREE.TextureLoader().load(
    url,
    () => {
      const entry = textureCache.get(url);
      if (entry) entry.loaded = true;
      onLoad?.();
    },
    undefined,
    () => {
      /* broken image: keep the placeholder look */
    },
  );
  tex.colorSpace = THREE.SRGBColorSpace;
  textureCache.set(url, { tex, loaded: false });
  return tex;
}

/** A soft pastel placeholder picture drawn on a canvas (used when a memory has no photo yet). */
export function makePlaceholderPhoto(emoji: string, from = "#F8DCE8", to = "#E8DDF8"): THREE.Texture {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext("2d")!;
  const grad = ctx.createLinearGradient(0, 0, 256, 256);
  grad.addColorStop(0, from);
  grad.addColorStop(1, to);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  ctx.fillStyle = "rgba(255,255,255,0.45)";
  ctx.beginPath();
  ctx.arc(80, 70, 46, 0, Math.PI * 2);
  ctx.arc(180, 190, 60, 0, Math.PI * 2);
  ctx.fill();
  ctx.font = '84px "Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji",sans-serif';
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(emoji || "💗", 128, 138);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
