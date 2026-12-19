import * as THREE from "three";
import type { GardenPlot, RoomZone, WorldConfig } from "@little-us/types";
import { WORLD_THEMES, ZONES } from "@little-us/shared";
import {
  at,
  box,
  cone,
  cyl,
  disposeTree,
  hexToRgb,
  heartMesh,
  lighten,
  makeLabelSprite,
  mat,
  mix,
  rbox,
  sph,
  torus,
} from "../utils";
import { createWorldDecor } from "./WorldDecor";
import type { GraphicsQuality } from "../quality";

export interface EnvironmentHandle {
  group: THREE.Group;
  /** Tall exterior wall boxes so the orbit camera never passes through them. */
  cameraColliders: THREE.Box3[];
  applyWorld: (world: WorldConfig | null) => void;
  updateGarden: (plots: GardenPlot[]) => void;
  setQuality: (quality: GraphicsQuality) => void;
  update: (dt: number, time: number) => void;
  dispose: () => void;
}

const WOOD = "#E3C3A2";
const WOOD_DARK = "#C08F68";
const WHITE = "#FFFBF7";
const STONE = "#EFE6DA";
const DEFAULT_WALL = "#FFF6F0";
const DEFAULT_FLOOR = "#F7E3E6";

export const POND_POS = { x: 14.8, z: 11.7 };
export const PLOT_POSITIONS: { x: number; z: number }[] = [
  { x: -10.3, z: 18.25 },
  { x: -8.5, z: 18.25 },
  { x: -6.7, z: 18.25 },
  { x: -10.3, z: 16.65 },
  { x: -8.5, z: 16.65 },
  { x: -6.7, z: 16.65 },
];

const FLOWER_PETAL: Record<string, string> = {
  daisy: "#FFFFFF",
  tulip: "#F4A6C0",
  matahari: "#F7C948",
  lavender: "#C7B2EC",
  sakura: "#F8B8CE",
};

function ownMat(color: string, opts: { rough?: number; metal?: number; transparent?: boolean; opacity?: number; side?: THREE.Side; emissive?: string; emissiveIntensity?: number } = {}): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({
    color,
    roughness: opts.rough ?? 0.85,
    metalness: opts.metal ?? 0.03,
    transparent: Boolean(opts.transparent),
    opacity: opts.opacity ?? 1,
    side: opts.side ?? THREE.FrontSide,
    emissive: opts.emissive ?? "#000000",
    emissiveIntensity: opts.emissiveIntensity ?? (opts.emissive ? 1 : 0),
  });
  m.userData.own = true;
  return m;
}

/** Flat circle image used for sakura petals. */
function petalTexture(): THREE.Texture {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const ctx = c.getContext("2d")!;
  ctx.translate(32, 32);
  ctx.fillStyle = "#FFD3E2";
  ctx.beginPath();
  ctx.moveTo(0, 24);
  ctx.bezierCurveTo(-26, 6, -22, -20, -6, -14);
  ctx.bezierCurveTo(-2, -12, 0, -8, 0, -6);
  ctx.bezierCurveTo(0, -8, 2, -12, 6, -14);
  ctx.bezierCurveTo(22, -20, 26, 6, 0, 24);
  ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.55)";
  ctx.beginPath();
  ctx.arc(-3, 2, 4, 0, Math.PI * 2);
  ctx.fill();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function starTexture(): THREE.Texture {
  const c = document.createElement("canvas");
  c.width = c.height = 48;
  const ctx = c.getContext("2d")!;
  const g = ctx.createRadialGradient(24, 24, 0, 24, 24, 22);
  g.addColorStop(0, "rgba(255,255,255,1)");
  g.addColorStop(0.35, "rgba(255,246,214,0.9)");
  g.addColorStop(1, "rgba(255,246,214,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 48, 48);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function createEnvironment(scene: THREE.Scene, opts: { highQuality?: boolean; quality?: GraphicsQuality }): EnvironmentHandle {
  let quality: GraphicsQuality = opts.quality ?? (opts.highQuality === false ? "low" : "high");
  const group = new THREE.Group();
  group.name = "world-environment";
  scene.add(group);

  // ── Dynamic materials ────────────────────────────────────────────────────
  const grassMat = ownMat("#B9DFC4", { rough: 1 });
  const wallMat = ownMat(DEFAULT_WALL, { rough: 0.92 });
  const trimMat = ownMat("#FFFFFF", { rough: 0.8 });
  const accentMat = ownMat("#F4B6C8", { rough: 0.7 });
  const floorMats: Record<string, THREE.MeshStandardMaterial> = {};
  const FLOOR_ZONES: { key: string; x: number; z: number; w: number; d: number; color: string }[] = [
    { key: "living", x: 0, z: 1.2, w: 8, d: 6.8, color: "#FBE8EF" },
    { key: "living2", x: 0, z: -5.6, w: 6, d: 6.8, color: "#FBE8EF" },
    { key: "bedroom", x: -9.5, z: -5.6, w: 13, d: 6.8, color: "#EEE5FA" },
    { key: "kitchen", x: 10.75, z: -5.6, w: 15.5, d: 6.8, color: "#FFF3E0" },
    { key: "bathroom", x: -10, z: 1.2, w: 12, d: 6.8, color: "#E3F4ED" },
    { key: "memory_room", x: 11.25, z: 1.2, w: 14.5, d: 6.8, color: "#F2E4F4" },
  ];
  const ZONE_FLOOR_COLOR: Record<string, string> = {};
  for (const f of FLOOR_ZONES) {
    if (f.key === "living2") continue;
    ZONE_FLOOR_COLOR[f.key] = f.color;
  }
  const floors: { mesh: THREE.Mesh; zone: string }[] = [];

  // ── Ground ────────────────────────────────────────────────────────────────
  const groundGeo = new THREE.CircleGeometry(52, 56);
  const ground = new THREE.Mesh(groundGeo, grassMat);
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.025;
  ground.receiveShadow = true;
  group.add(ground);
  // slightly different lawn patch inside the fence for a cozy framed look
  const lawnMat = ownMat("#C6E8CE", { rough: 1, transparent: true, opacity: 0.55 });
  const lawn = new THREE.Mesh(new THREE.PlaneGeometry(38.6, 13.4), lawnMat);
  lawn.rotation.x = -Math.PI / 2;
  lawn.position.set(0, -0.012, 12.9);
  lawn.receiveShadow = true;
  group.add(lawn);

  // House slab
  group.add(at(rbox(35.2, 0.07, 14.2, 0.03, "#F3E7DA"), 1.25, 0.0, -2.2));

  // Floors
  for (const f of FLOOR_ZONES) {
    const m = ownMat(f.color, { rough: 0.9 });
    floorMats[f.key] = m;
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(f.w, f.d), m);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(f.x, 0.035, f.z);
    mesh.receiveShadow = true;
    group.add(mesh);
    floors.push({ mesh, zone: f.key });
  }
  // soft checker/detail strip inside the memory room + living rug glow area
  const detail = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 6.6), ownMat("#F8DCE8", { transparent: true, opacity: 0.35 }));
  detail.rotation.x = -Math.PI / 2;
  detail.position.set(0, 0.04, 1.2);
  group.add(detail);

  // ── Walls ─────────────────────────────────────────────────────────────────
  const addWall = (x1: number, z1: number, x2: number, z2: number, h: number, thick = 0.2, cap = true) => {
    const len = Math.hypot(x2 - x1, z2 - z1);
    const cx = (x1 + x2) / 2;
    const cz = (z1 + z2) / 2;
    const alongX = Math.abs(x2 - x1) >= Math.abs(z2 - z1);
    const geo = new THREE.BoxGeometry(alongX ? len : thick, h, alongX ? thick : len);
    const mesh = new THREE.Mesh(geo, wallMat);
    mesh.position.set(cx, h / 2 + 0.03, cz);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
    if (cap) {
      const cgeo = new THREE.BoxGeometry(alongX ? len + 0.04 : thick + 0.07, 0.07, alongX ? thick + 0.07 : len + 0.04);
      const capMesh = new THREE.Mesh(cgeo, trimMat);
      capMesh.position.set(cx, h + 0.06, cz);
      capMesh.castShadow = true;
      group.add(capMesh);
    }
  };

  // exterior shell
  addWall(-16, -9, 18.5, -9, 2.65, 0.24);
  addWall(-16, -9, -16, 0.7, 2.65, 0.22);
  addWall(-16, 0.7, -16, 4.6, 0.74, 0.22);
  addWall(18.5, -9, 18.5, 0.7, 2.65, 0.22);
  addWall(18.5, 0.7, 18.5, 4.6, 0.74, 0.22);
  addWall(-16, 4.6, -1.75, 4.6, 0.74, 0.22);
  addWall(1.75, 4.6, 18.5, 4.6, 0.74, 0.22);
  // balcony door posts
  for (const px of [-1.75, 1.75]) {
    group.add(at(rbox(0.26, 1.7, 0.3, 0.05, WHITE), px, 0.85, 4.6));
    group.add(at(heartMesh(0.22, "#F4B6C8", 0.07), px, 1.78, 4.6));
  }
  group.add(at(rbox(3.9, 0.12, 0.34, 0.05, WHITE), 0, 1.78, 4.6));
  // partitions (cut-away height)
  const PH = 1.32;
  addWall(-16, -2.2, -6.3, -2.2, PH, 0.16);
  addWall(-4.5, -2.2, -3, -2.2, PH, 0.16);
  addWall(3, -2.2, 7.8, -2.2, PH, 0.16);
  addWall(9.6, -2.2, 18.5, -2.2, PH, 0.16);
  addWall(-3, -9, -3, -6.3, PH, 0.16);
  addWall(-3, -4.5, -3, -2.2, PH, 0.16);
  addWall(3, -9, 3, -6.3, PH, 0.16);
  addWall(3, -4.5, 3, -2.2, PH, 0.16);
  addWall(-4, -2.2, -4, 0.3, PH, 0.16);
  addWall(-4, 2.1, -4, 4.6, PH, 0.16);
  addWall(4, -2.2, 4, 0.3, PH, 0.16);
  addWall(4, 2.1, 4, 4.6, PH, 0.16);

  // wall windows (on the tall back wall)
  const addWindow = (x: number, w = 1.9, h = 1.25) => {
    const g = new THREE.Group();
    g.position.set(x, 1.5, -8.86);
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.2, h - 0.2), ownMat("#CDEBF7", { rough: 0.2, metal: 0.1, emissive: "#BFE3F2", emissiveIntensity: 0.18 }));
    g.add(glass);
    g.add(at(rbox(w, 0.1, 0.1, 0.03, WHITE), 0, h / 2, 0.02));
    g.add(at(rbox(w, 0.12, 0.16, 0.04, WHITE), 0, -h / 2, 0.05));
    g.add(at(rbox(0.1, h, 0.1, 0.03, WHITE), -w / 2, 0, 0.02));
    g.add(at(rbox(0.1, h, 0.1, 0.03, WHITE), w / 2, 0, 0.02));
    g.add(at(box(0.05, h - 0.2, 0.05, WHITE), 0, 0, 0.03));
    g.add(at(box(w - 0.2, 0.05, 0.05, WHITE), 0, 0, 0.03));
    // curtains
    for (const s of [-1, 1]) {
      g.add(at(rbox(0.34, h + 0.2, 0.1, 0.05, s < 0 ? "#F4B6C8" : "#F8DCE8"), s * (w / 2 + 0.16), 0.02, 0.12));
      g.add(at(torus(0.1, 0.04, s < 0 ? "#F4B6C8" : "#F8DCE8", { ts: 14 }), s * (w / 2 + 0.16), 0.02, 0.17));
    }
    g.add(at(cyl(0.035, 0.035, w + 0.9, "#D9B48C", { seg: 8 }), 0, h / 2 + 0.16, 0.1, 0, 0, Math.PI / 2));
    group.add(g);
  };
  addWindow(-11.5, 2.1, 1.3);
  addWindow(-0.2, 2.2, 1.3);
  addWindow(10.8, 2.1, 1.3);
  addWindow(15.6, 1.4, 1.2);

  // heart garland on the living back wall
  for (let i = 0; i < 7; i++) {
    group.add(at(heartMesh(0.17, ["#F4B6C8", "#E8DDF8", "#A8D8C0", "#F7D08A"][i % 4], 0.06), -2.4 + i * 0.8, 2.3 - Math.sin((i / 6) * Math.PI) * 0.24, -8.8));
  }
  // framed hearts on walls
  const wallHeart = (x: number, y: number, z: number, ry: number, color: string) => {
    const fr = new THREE.Group();
    fr.position.set(x, y, z);
    fr.rotation.y = ry;
    fr.add(at(rbox(0.7, 0.7, 0.07, 0.05, WHITE), 0, 0, 0));
    fr.add(at(heartMesh(0.34, color, 0.08), 0, 0, 0.05));
    group.add(fr);
  };
  wallHeart(6.2, 1.85, 4.49, 0, "#E8DDF8");
  wallHeart(12.4, 1.9, 4.49, 0, "#F4B6C8");
  wallHeart(16.2, 1.9, 4.49, 0, "#A8D8C0");

  // zone labels (always readable, never collide)
  const zoneLabels: [RoomZone, number, number][] = [
    ["living", 0, 2.6],
    ["bedroom", -9.5, -5.2],
    ["kitchen", 10.75, -5.2],
    ["bathroom", -10, 1.6],
    ["memory_room", 11.25, 1.4],
  ];
  for (const [zone, x, z] of zoneLabels) {
    const info = ZONES.find((zz) => zz.id === zone);
    if (!info) continue;
    const sp = makeLabelSprite(`${info.emoji} ${info.label}`, { fontSize: 40, worldHeight: 0.46, bg: "rgba(255,255,255,0.82)", border: info.color, color: "#6B5566" });
    sp.position.set(x, 0.55, z);
    group.add(sp);
  }

  // ── Balcony ───────────────────────────────────────────────────────────────
  const deck = at(rbox(8, 0.14, 1.66, 0.05, "#EBD8C2"), 0, 0.07, 5.43);
  deck.receiveShadow = true;
  group.add(deck);
  for (let i = 0; i < 7; i++) group.add(at(box(0.04, 0.012, 1.6, "#DCC4A9"), -3 + i, 0.146, 5.43));
  // railings
  const rail = (x1: number, z1: number, x2: number, z2: number) => {
    const len = Math.hypot(x2 - x1, z2 - z1);
    const n = Math.max(2, Math.round(len / 0.62));
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      group.add(at(rbox(0.08, 0.78, 0.08, 0.025, WHITE), x1 + (x2 - x1) * t, 0.53, z1 + (z2 - z1) * t));
    }
    const cx = (x1 + x2) / 2;
    const cz = (z1 + z2) / 2;
    const alongX = Math.abs(x2 - x1) >= Math.abs(z2 - z1);
    group.add(at(rbox(alongX ? len + 0.1 : 0.11, 0.09, alongX ? 0.11 : len + 0.1, 0.035, WHITE), cx, 0.93, cz));
    group.add(at(rbox(alongX ? len : 0.05, 0.05, alongX ? 0.05 : len, 0.02, "#F8DCE8"), cx, 0.62, cz));
  };
  rail(-4, 4.65, -4, 6.26);
  rail(4, 4.65, 4, 6.26);
  rail(-4, 6.26, -0.95, 6.26);
  rail(0.95, 6.26, 4, 6.26);
  // steps
  group.add(at(rbox(2.0, 0.1, 0.42, 0.04, "#EBD8C2"), 0, 0.05, 6.45));
  group.add(at(rbox(2.2, 0.08, 0.42, 0.04, "#E3CDB5"), 0, 0.03, 6.86));
  // (curved stepping-stone paths from the balcony steps are built by WorldDecor)

  // ── Picket fence around the garden ────────────────────────────────────────
  const fencePickMat = ownMat(WHITE, { rough: 0.85 });
  const addFenceRun = (x1: number, z1: number, x2: number, z2: number) => {
    const len = Math.hypot(x2 - x1, z2 - z1);
    const alongX = Math.abs(x2 - x1) >= Math.abs(z2 - z1);
    const n = Math.floor(len / 0.72);
    for (let i = 0; i <= n; i++) {
      const t = i / Math.max(1, n);
      const px = x1 + (x2 - x1) * t;
      const pz = z1 + (z2 - z1) * t;
      const picket = new THREE.Mesh(new THREE.BoxGeometry(alongX ? 0.11 : 0.05, 0.82, alongX ? 0.05 : 0.11), fencePickMat);
      picket.position.set(px, 0.41, pz);
      picket.castShadow = true;
      group.add(picket);
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.16, 4), fencePickMat);
      tip.rotation.y = Math.PI / 4;
      tip.position.set(px, 0.9, pz);
      group.add(tip);
    }
    const cx = (x1 + x2) / 2;
    const cz = (z1 + z2) / 2;
    for (const y of [0.3, 0.66]) group.add(at(box(alongX ? len : 0.06, 0.07, alongX ? 0.06 : len, WHITE), cx, y, cz));
    const posts = Math.max(1, Math.round(len / 4.4));
    for (let i = 0; i <= posts; i++) {
      const t = i / posts;
      group.add(at(rbox(0.2, 1.05, 0.2, 0.04, WHITE), x1 + (x2 - x1) * t, 0.52, z1 + (z2 - z1) * t));
      group.add(at(heartMesh(0.2, "#F4B6C8", 0.06), x1 + (x2 - x1) * t, 1.16, z1 + (z2 - z1) * t));
    }
  };
  addFenceRun(-19.6, 19.6, 19.6, 19.6);
  addFenceRun(-19.6, 5.9, -19.6, 19.6);
  addFenceRun(19.6, 5.9, 19.6, 19.6);
  // garden gate posts (decorative, at the balcony steps line)
  for (const gx of [-1.35, 1.35]) {
    group.add(at(rbox(0.26, 1.3, 0.26, 0.05, WHITE), gx, 0.65, 7.0));
    group.add(at(heartMesh(0.26, "#F4B6C8", 0.07), gx, 1.48, 7.0));
  }

  // ── Flowering bushes along the house front ────────────────────────────────
  const bushAt = (x: number, z: number, color: string, s = 1) => {
    const b = new THREE.Group();
    b.position.set(x, 0, z);
    b.scale.setScalar(s);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      b.add(at(sph(0.36, i % 2 ? "#9ED2AC" : "#B2DEC0", { rough: 0.95 }), Math.cos(a) * 0.28, 0.3 + (i % 2) * 0.08, Math.sin(a) * 0.24));
    }
    b.add(at(sph(0.42, "#A8D8B9", { rough: 0.95 }), 0, 0.44, 0));
    for (let i = 0; i < 6; i++) {
      const a = i * 1.7;
      b.add(at(sph(0.09, color), Math.cos(a) * 0.42, 0.52 + (i % 3) * 0.1, Math.sin(a) * 0.34 + 0.1));
    }
    group.add(b);
  };
  bushAt(-14.6, 5.2, "#F4A6C0");
  bushAt(-11.4, 5.25, "#C7B2EC");
  bushAt(-8.2, 5.2, "#FFF0D5");
  bushAt(-5.4, 5.3, "#F4A6C0", 0.9);
  bushAt(5.6, 5.3, "#F7D08A", 0.9);
  bushAt(8.4, 5.2, "#F4A6C0");
  bushAt(11.2, 5.25, "#C7B2EC");
  bushAt(14.2, 5.2, "#FFF0D5");
  bushAt(16.8, 5.3, "#F4A6C0", 0.85);

  // ── Backdrop trees & hills beyond the fence ───────────────────────────────
  const backTrees: [number, number, number, string][] = [
    [-23.5, 21.5, 1.25, "#9ED2AC"],
    [23, 21, 1.15, "#F4B6C8"],
    [-24, 10, 1.05, "#A8D8B9"],
    [24.5, 9, 1.2, "#F7C4D6"],
    [-23, -6, 1.3, "#9ED2AC"],
    [24, -5, 1.2, "#B7DFC0"],
    [-12, 23, 0.9, "#F4B6C8"],
    [8, 23.5, 1.0, "#A8D8B9"],
    [16, 23, 0.85, "#C7B2EC"],
  ];
  for (const [tx, tz, ts, tc] of backTrees) {
    const t = new THREE.Group();
    t.position.set(tx, 0, tz);
    t.scale.setScalar(ts);
    t.add(at(cyl(0.28, 0.42, 2.8, "#A9826A", { seg: 10 }), 0, 1.4, 0));
    const blobs: [number, number, number, number][] = [[0, 3.6, 0, 1.35], [-0.9, 3.2, 0.2, 1.0], [0.9, 3.3, -0.1, 1.05], [0.1, 4.5, 0, 0.95]];
    blobs.forEach(([bx, by, bz, br], i) => t.add(at(sph(br, i % 2 ? lighten(tc, 0.18) : tc, { rough: 0.95 }), bx, by, bz)));
    for (let i = 0; i < 5; i++) {
      const a = i * 1.3;
      t.add(at(heartMesh(0.2, "#FFFFFF", 0.06), Math.cos(a) * 1.25, 3.1 + (i % 3) * 0.5, Math.sin(a) * 1.05, 0, a, 0.2));
    }
    group.add(t);
  }
  // soft distant hill pods
  for (const [hx, hz, hr, hc] of [[-30, 34, 12, "#C9E6D0"], [30, 36, 13, "#CFE8D6"], [0, 42, 14, "#D6ECDB"]] as [number, number, number, string][]) {
    const hill = new THREE.Mesh(new THREE.SphereGeometry(hr, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), mat(hc));
    hill.scale.set(1.4, 0.35, 0.8);
    hill.position.set(hx, -0.4, hz);
    group.add(hill);
  }

  // ── Fishing pond ──────────────────────────────────────────────────────────
  const pond = new THREE.Group();
  pond.position.set(POND_POS.x, 0, POND_POS.z);
  pond.add(at(cyl(2.5, 2.62, 0.1, "#F1E3C8", { seg: 30 }), 0, 0.02, 0));
  (pond.children[0] as THREE.Mesh).scale.set(1, 1, 0.84);
  const waterMat = ownMat("#93D3EC", { rough: 0.12, metal: 0.18, transparent: true, opacity: 0.92, emissive: "#7CC8E8", emissiveIntensity: 0.12 });
  const water = new THREE.Mesh(new THREE.CylinderGeometry(2.26, 2.26, 0.06, 34), waterMat);
  water.position.y = 0.07;
  water.scale.set(1, 1, 0.84);
  pond.add(water);
  const rippleMat = new THREE.MeshBasicMaterial({ color: "#FFFFFF", transparent: true, opacity: 0.45, depthWrite: false });
  rippleMat.userData.own = true;
  const ripples: THREE.Mesh[] = [];
  for (let i = 0; i < 3; i++) {
    const r = new THREE.Mesh(new THREE.RingGeometry(0.3, 0.36, 28), rippleMat.clone());
    (r.material as THREE.MeshBasicMaterial).userData.own = true;
    r.rotation.x = -Math.PI / 2;
    r.position.set(-0.5 + i * 0.7, 0.105, -0.2 + (i % 2) * 0.5);
    pond.add(r);
    ripples.push(r);
  }
  // koi fish swimming under the surface
  const kois: { mesh: THREE.Group; a: number; r: number; speed: number }[] = [];
  for (let i = 0; i < 3; i++) {
    const k = new THREE.Group();
    k.add(at(sph(0.16, i === 0 ? "#FFFFFF" : i === 1 ? "#FFB36B" : "#FF8E8E", { rough: 0.5 }), 0, 0, 0));
    (k.children[0] as THREE.Mesh).scale.set(0.7, 0.45, 1.5);
    k.add(at(cone(0.1, 0.2, i === 1 ? "#FFB36B" : "#FFFFFF", { rough: 0.5 }), 0, 0, 0.3, Math.PI / 2));
    k.add(at(sph(0.07, "#F26D7D"), i === 0 ? 0.05 : -0.09, 0.02, -0.05));
    k.position.y = 0.045;
    pond.add(k);
    kois.push({ mesh: k, a: i * 2.1, r: 0.9 + i * 0.38, speed: 0.32 + i * 0.07 });
  }
  // lily pads
  for (const [lx, lz, lr] of [[0.9, 0.55, 0.24], [-0.95, 0.5, 0.2], [0.35, -0.85, 0.22], [-0.5, -0.7, 0.17], [1.35, -0.3, 0.16]] as [number, number, number][]) {
    pond.add(at(cyl(lr, lr, 0.025, "#8FC9A0", { seg: 14 }), lx, 0.108, lz));
    if (lr > 0.18) {
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        pond.add(at(sph(0.06, i % 2 ? "#FBD0E0" : "#FFFFFF"), lx + Math.cos(a) * 0.09, 0.16, lz + Math.sin(a) * 0.09));
      }
      pond.add(at(sph(0.05, "#F7D08A"), lx, 0.17, lz));
    }
  }
  // dock
  const dock = new THREE.Group();
  dock.position.set(-2.0, 0, 0.3);
  for (let i = 0; i < 4; i++) dock.add(at(rbox(0.42, 0.07, 1.2, 0.025, i % 2 ? "#D9B48C" : "#E3C3A2"), -0.3 + i * 0.44, 0.32, 0));
  for (const dx of [-0.75, 0.75]) for (const dz of [-0.48, 0.48]) dock.add(at(cyl(0.06, 0.07, 0.62, WOOD_DARK, { seg: 8 }), dx, 0.16, dz));
  dock.add(at(cyl(0.025, 0.03, 1.5, "#B9A0E0", { seg: 6 }), 0.95, 0.55, -0.4, 0.35, 0, -0.55));
  dock.add(at(cyl(0.012, 0.012, 0.75, "#FFFFFF", { seg: 4 }), 0.42, 0.6, -0.25, 0.35, 0, -0.55));
  dock.add(at(sph(0.05, "#F4A6C0"), 1.24, 1.02, -0.68));
  pond.add(dock);
  // reeds + sign
  for (let i = 0; i < 7; i++) {
    const a = -0.9 + i * 0.2;
    const rx = Math.cos(a) * 2.4;
    const rz = Math.sin(a) * 2.0;
    pond.add(at(cyl(0.025, 0.035, 0.9 + (i % 3) * 0.22, "#7BAE8A", { seg: 5 }), rx, 0.5, rz, 0, 0, (i % 2 ? 1 : -1) * 0.1));
    pond.add(at(capsuleLocal(0.055, 0.22, "#A9826A"), rx + (i % 2 ? 0.05 : -0.05), 1.08 + (i % 3) * 0.2, rz));
  }
  pond.add(at(rbox(0.08, 0.9, 0.08, 0.03, WOOD_DARK), 2.0, 0.45, -1.35));
  pond.add(at(rbox(1.0, 0.5, 0.09, 0.06, "#FFF6EC"), 2.0, 0.95, -1.3));
  pond.add(at(heartMesh(0.24, "#F4A6C0", 0.07), 2.0, 0.96, -1.23));
  pond.add(at(rbox(0.7, 0.06, 0.04, 0.02, "#D9B48C"), 2.0, 0.8, -1.24));
  const pondLabel = makeLabelSprite("🎣 Kolam Mancing", { fontSize: 40, worldHeight: 0.44, bg: "rgba(255,255,255,0.88)", border: "#9CC7E8", color: "#4E6A85" });
  pondLabel.position.set(-0.4, 1.55, 0);
  pond.add(pondLabel);
  group.add(pond);

  // ── Garden plots ──────────────────────────────────────────────────────────
  interface PlotRuntime {
    root: THREE.Group;
    crops: THREE.Group;
    sig: string;
  }
  const plotsRuntime: PlotRuntime[] = PLOT_POSITIONS.map((p, i) => {
    const root = new THREE.Group();
    root.position.set(p.x, 0, p.z);
    root.add(at(rbox(1.5, 0.18, 1.5, 0.05, WOOD), 0, 0.09, 0));
    root.add(at(rbox(1.58, 0.07, 1.58, 0.035, lighten(WOOD, 0.25)), 0, 0.2, 0));
    root.add(at(rbox(1.3, 0.1, 1.3, 0.04, "#8A6A58"), 0, 0.21, 0));
    for (const [cx, cz] of [[-0.72, -0.72], [0.72, -0.72], [-0.72, 0.72], [0.72, 0.72]] as [number, number][]) {
      root.add(at(rbox(0.12, 0.3, 0.12, 0.03, WOOD_DARK), cx, 0.15, cz));
    }
    const num = makeLabelSprite(`${i + 1}`, { fontSize: 34, worldHeight: 0.3, bg: "rgba(255,255,255,0.85)", border: "#C7B2EC", color: "#7A6478" });
    num.position.set(-0.72, 0.44, 0.72);
    root.add(num);
    const crops = new THREE.Group();
    crops.position.y = 0.26;
    root.add(crops);
    // soil furrows for empty plots
    for (const fz of [-0.35, 0, 0.35]) crops.add(at(rbox(1.05, 0.05, 0.12, 0.03, "#9A7A66"), 0, 0.01, fz));
    group.add(root);
    return { root, crops, sig: "empty|" };
  });

  const rebuildCrops = (rt: PlotRuntime, plot: GardenPlot | undefined) => {
    const stage = plot?.stage ?? "empty";
    const key = plot?.flowerKey ?? "";
    const watered = Boolean(plot?.wateredBy && plot.wateredBy.length > 0 && stage !== "bloom");
    const sig = `${stage}|${key}|${watered ? 1 : 0}`;
    if (rt.sig === sig) return;
    rt.sig = sig;
    const old = rt.crops.children.slice();
    for (const ch of old) {
      rt.crops.remove(ch);
      disposeTree(ch);
    }
    if (stage === "empty") {
      for (const fz of [-0.35, 0, 0.35]) rt.crops.add(at(rbox(1.05, 0.05, 0.12, 0.03, "#9A7A66"), 0, 0.01, fz));
      for (const [sx, sz] of [[-0.3, 0.3], [0.25, -0.3], [0.05, 0.02]] as [number, number][]) rt.crops.add(at(sph(0.04, "#F7D08A"), sx, 0.05, sz));
      return;
    }
    const petal = FLOWER_PETAL[key] || "#F4A6C0";
    const spots: [number, number][] = [[-0.36, -0.34], [0.36, -0.34], [-0.36, 0.34], [0.36, 0.34], [0, 0]];
    spots.forEach(([sx, sz], i) => {
      const p = new THREE.Group();
      p.position.set(sx, 0, sz);
      if (stage === "sprout") {
        p.add(at(cyl(0.022, 0.028, 0.24, "#7DBE92", { seg: 6 }), 0, 0.12, 0));
        for (const s of [-1, 1]) {
          const leaf = at(sph(0.085, i % 2 ? "#9ED2AC" : "#B2DEC0"), s * 0.07, 0.25, 0);
          leaf.scale.set(1.2, 0.35, 0.65);
          leaf.rotation.z = s * 0.5;
          p.add(leaf);
        }
      } else {
        const tall = stage === "bud" ? 0.42 : 0.56;
        p.add(at(cyl(0.025, 0.032, tall, "#7DBE92", { seg: 6 }), 0, tall / 2, 0));
        for (const s of [-1, 1]) {
          const leaf = at(sph(0.1, "#9ED2AC"), s * 0.1, tall * 0.45, 0.02);
          leaf.scale.set(1.25, 0.3, 0.7);
          leaf.rotation.z = s * 0.55;
          p.add(leaf);
        }
        if (stage === "bud") {
          const bud = at(sph(0.1, petal), 0, tall + 0.08, 0);
          bud.scale.set(0.8, 1.15, 0.8);
          p.add(bud);
          p.add(at(sph(0.06, "#8FC9A0"), 0, tall - 0.02, 0));
        } else {
          for (let j = 0; j < 6; j++) {
            const a = (j / 6) * Math.PI * 2;
            const pe = at(sph(0.1, j % 2 && key === "sakura" ? "#FFD9E6" : petal), Math.cos(a) * 0.11, tall + 0.09, Math.sin(a) * 0.11);
            pe.scale.set(1, 0.45, 1);
            p.add(pe);
          }
          p.add(at(sph(0.075, key === "matahari" ? "#B9812E" : "#FFD36E"), 0, tall + 0.12, 0));
          if (i === 2) p.add(at(heartMesh(0.13, "#FFFFFF", 0.04), 0.18, tall + 0.3, 0.05));
        }
      }
      rt.crops.add(p);
    });
    if (watered) {
      for (const [dx, dz] of [[-0.45, 0.45], [0.45, -0.45]] as [number, number][]) {
        const drop = at(sph(0.055, "#7FC8EF", { emissive: "#7FC8EF", emissiveIntensity: 0.5 }), dx, 0.1, dz);
        drop.scale.set(0.8, 1.2, 0.8);
        rt.crops.add(drop);
      }
    }
  };

  // ── Sky dressing: clouds, sun, petals, stars ──────────────────────────────
  const cloudMat = new THREE.MeshBasicMaterial({ color: "#FFFFFF", transparent: true, opacity: 0.92 });
  cloudMat.userData.own = true;
  const clouds: { g: THREE.Group; speed: number; x0: number; y: number; z: number; range: number }[] = [];
  for (let i = 0; i < 7; i++) {
    const c = new THREE.Group();
    const n = 4 + (i % 2);
    for (let j = 0; j < n; j++) {
      const m = new THREE.Mesh(new THREE.SphereGeometry(1.2 + ((j * 7 + i * 3) % 5) * 0.22, 10, 8), cloudMat);
      m.position.set((j - n / 2) * 1.15, (j % 2) * 0.35, ((j * 5 + i) % 3) * 0.4 - 0.4);
      m.scale.y = 0.72;
      c.add(m);
    }
    const y = 15 + (i % 3) * 3.5;
    const z = -26 + (i % 4) * 14;
    const x0 = -34 + i * 11;
    c.position.set(x0, y, z);
    group.add(c);
    clouds.push({ g: c, speed: 0.25 + (i % 3) * 0.12, x0, y, z, range: 70 });
  }
  const sunMat = new THREE.MeshBasicMaterial({ color: "#FFF3D0", transparent: true, opacity: 0.95 });
  sunMat.userData.own = true;
  const sun = new THREE.Mesh(new THREE.SphereGeometry(3.4, 18, 14), sunMat);
  sun.position.set(-24, 22, -34);
  group.add(sun);
  const sunHalo = new THREE.Mesh(new THREE.RingGeometry(4.2, 6.2, 28), new THREE.MeshBasicMaterial({ color: "#FFF6DE", transparent: true, opacity: 0.28, side: THREE.DoubleSide, depthWrite: false }));
  sunHalo.position.copy(sun.position);
  sunHalo.lookAt(0, 2, 6);
  group.add(sunHalo);
  const moonMat = new THREE.MeshBasicMaterial({ color: "#EEF2FF", transparent: true, opacity: 0.95, fog: false });
  moonMat.userData.own = true;
  const moon = new THREE.Mesh(new THREE.SphereGeometry(2.1, 18, 14), moonMat);
  moon.position.set(15, 27, -37);
  moon.visible = false;
  const moonHalo = new THREE.Mesh(new THREE.RingGeometry(2.5, 4.3, 26), new THREE.MeshBasicMaterial({ color: "#DCE4FF", transparent: true, opacity: 0.18, side: THREE.DoubleSide, depthWrite: false, fog: false }));
  moonHalo.position.set(0, 0, 0.6);
  moon.add(moonHalo);
  group.add(moon);

  const PETAL_COUNT = 150;
  const petalGeo = new THREE.BufferGeometry();
  const petalPos = new Float32Array(PETAL_COUNT * 3);
  const petalSeed = new Float32Array(PETAL_COUNT * 4);
  for (let i = 0; i < PETAL_COUNT; i++) {
    petalPos[i * 3] = -24 + Math.random() * 48;
    petalPos[i * 3 + 1] = Math.random() * 13;
    petalPos[i * 3 + 2] = -12 + Math.random() * 33;
    petalSeed[i * 4] = 0.5 + Math.random() * 1.1;
    petalSeed[i * 4 + 1] = Math.random() * Math.PI * 2;
    petalSeed[i * 4 + 2] = 0.6 + Math.random() * 0.9;
    petalSeed[i * 4 + 3] = 0.6 + Math.random() * 0.9;
  }
  petalGeo.setAttribute("position", new THREE.BufferAttribute(petalPos, 3));
  const petalTex = petalTexture();
  petalTex.userData = { own: true };
  const petalMat = new THREE.PointsMaterial({ map: petalTex, size: 0.46, transparent: true, opacity: 0.95, depthWrite: false, color: "#FFFFFF", sizeAttenuation: true });
  petalMat.userData.own = true;
  const petals = new THREE.Points(petalGeo, petalMat);
  petals.frustumCulled = false;
  petals.visible = false;
  group.add(petals);

  const STAR_COUNT = 320;
  const starGeo = new THREE.BufferGeometry();
  const starPos = new Float32Array(STAR_COUNT * 3);
  for (let i = 0; i < STAR_COUNT; i++) {
    const a = Math.random() * Math.PI * 2;
    const e = 0.08 + Math.random() * 1.25;
    const r = 62 + Math.random() * 6;
    starPos[i * 3] = Math.cos(a) * Math.cos(e) * r;
    starPos[i * 3 + 1] = Math.sin(e) * r * 0.85 + 4;
    starPos[i * 3 + 2] = Math.sin(a) * Math.cos(e) * r - 8;
  }
  starGeo.setAttribute("position", new THREE.BufferAttribute(starPos, 3));
  const starTex = starTexture();
  starTex.userData = { own: true };
  const starMat = new THREE.PointsMaterial({ map: starTex, size: 1.5, transparent: true, opacity: 0.9, depthWrite: false, color: "#FFF7DC", sizeAttenuation: true, fog: false });
  starMat.userData.own = true;
  const stars = new THREE.Points(starGeo, starMat);
  stars.frustumCulled = false;
  stars.visible = false;
  group.add(stars);

  // ── Lights ────────────────────────────────────────────────────────────────
  const hemi = new THREE.HemisphereLight("#FFF3F8", "#B9DFC4", 1.35);
  group.add(hemi);
  const ambient = new THREE.AmbientLight("#FFFFFF", 0.28);
  group.add(ambient);
  const sunLight = new THREE.DirectionalLight("#FFF3DF", 2.2);
  sunLight.position.set(15, 26, 16);
  sunLight.target.position.set(0, 0, 3);
  group.add(sunLight.target);
  sunLight.shadow.mapSize.set(quality === "high" ? 2048 : 1024, quality === "high" ? 2048 : 1024);
  sunLight.shadow.camera.left = -24;
  sunLight.shadow.camera.right = 24;
  sunLight.shadow.camera.top = 24;
  sunLight.shadow.camera.bottom = -24;
  sunLight.shadow.camera.near = 2;
  sunLight.shadow.camera.far = 80;
  sunLight.shadow.bias = -0.0006;
  sunLight.shadow.normalBias = 0.04;
  sunLight.castShadow = quality !== "low";
  group.add(sunLight);
  // soft pink fill from the opposite side so shadows stay pastel
  const fill = new THREE.DirectionalLight("#F8DCE8", 0.55);
  fill.position.set(-14, 12, -10);
  group.add(fill);

  // ── Handcrafted decor (WorldDecor.ts): paths, gazebo, flora, interiors ────
  const decor = createWorldDecor(group, { quality });
  const cameraColliders: THREE.Box3[] = [
    new THREE.Box3(new THREE.Vector3(-16.35, 0, -9.4), new THREE.Vector3(18.85, 3.1, -8.72)),
    new THREE.Box3(new THREE.Vector3(-16.45, 0, -9.2), new THREE.Vector3(-15.72, 2.92, 0.86)),
    new THREE.Box3(new THREE.Vector3(18.22, 0, -9.2), new THREE.Vector3(18.95, 2.92, 0.86)),
  ];

  // ── Theme / weather / day-night cycle ─────────────────────────────────────
  let weather: WorldConfig["weather"] = "petals";
  let currentWorld: WorldConfig | null = null;
  let worldTheme = WORLD_THEMES[0];
  let gardenStyle: string = "classic";
  let snapAtmo = true;
  const themeOf = (world: WorldConfig | null) => WORLD_THEMES.find((t) => t.value === (world?.theme ?? "sakura")) ?? WORLD_THEMES[0];
  const skyColor = new THREE.Color("#FBE3EC");
  scene.background = skyColor;
  const fog = new THREE.Fog("#FBE3EC", 42, 92);
  scene.fog = fog;
  const CYCLE_SECONDS = 360;
  let dayAmt = 1;
  let duskAmt = 0;
  let nightAmt = 0;
  const tmpC = new THREE.Color();
  const cHemi = new THREE.Color();
  const cSun = new THREE.Color();
  const cCloud = new THREE.Color();
  const cWater = new THREE.Color();
  const smoothStep = (v: number) => {
    const c = Math.max(0, Math.min(1, v));
    return c * c * (3 - 2 * c);
  };

  const applyWorld = (world: WorldConfig | null) => {
    currentWorld = world;
    weather = world?.weather ?? "sunny";
    worldTheme = themeOf(world);
    gardenStyle = world?.gardenStyle ?? "classic";
    snapAtmo = true;
  };

  const configuredShadow = () => {
    sunLight.castShadow = quality !== "low";
    const size = quality === "high" ? 2048 : 1024;
    if (sunLight.shadow.mapSize.x !== size) {
      sunLight.shadow.mapSize.set(size, size);
      sunLight.shadow.map?.dispose();
      sunLight.shadow.map = null;
    }
    sunLight.shadow.needsUpdate = true;
  };
  configuredShadow();

  const applyParticlesQuality = () => {
    const pf = quality === "low" ? 0.36 : quality === "medium" ? 0.66 : 1;
    petalGeo.setDrawRange(0, Math.max(24, Math.floor(PETAL_COUNT * pf)));
    starGeo.setDrawRange(0, Math.max(80, Math.floor(STAR_COUNT * pf)));
  };
  applyParticlesQuality();
  const cloudCap = () => (quality === "low" ? 3 : quality === "medium" ? 5 : clouds.length);

  const tmp = new THREE.Vector3();

  const update = (dt: number, time: number) => {
    // 1. celestial targets (auto day-night cycle; "stars" weather locks to night)
    const phase = ((((time + 0.14 * CYCLE_SECONDS) % CYCLE_SECONDS) + CYCLE_SECONDS) % CYCLE_SECONDS) / CYCLE_SECONDS;
    let td = 1, tk = 0, tn = 0;
    if (weather === "stars") {
      td = 0; tk = 0.08; tn = 1;
    } else if (phase < 0.56) {
      td = 1;
    } else if (phase < 0.69) {
      const u = (phase - 0.56) / 0.13;
      td = 1 - smoothStep((u - 0.3) / 0.7);
      tk = Math.sin(u * Math.PI);
      tn = smoothStep((u - 0.35) / 0.65);
    } else if (phase < 0.92) {
      tn = 1;
    } else {
      const u = (phase - 0.92) / 0.08;
      tn = 1 - smoothStep(u / 0.8);
      tk = Math.sin(Math.min(1, u) * Math.PI) * 0.8;
      td = smoothStep((u - 0.3) / 0.7);
    }
    const k = snapAtmo ? 1 : 1 - Math.exp(-dt * 1.4);
    dayAmt += (td - dayAmt) * k;
    duskAmt += (tk - duskAmt) * k;
    nightAmt += (tn - nightAmt) * k;
    snapAtmo = false;
    const ws = Math.max(0.0001, dayAmt + duskAmt + nightAmt);
    const wD = dayAmt / ws, wK = duskAmt / ws, wN = nightAmt / ws;
    const B = (a: number, b: number, c: number) => a * wD + b * wK + c * wN;

    // 2. atmosphere colors
    const theme = worldTheme;
    const w = weather;
    const skyDay = w === "cloudy" ? mix(theme.sky, [214, 220, 232], 0.35) : theme.sky;
    skyColor
      .set(skyDay)
      .lerp(tmpC.set(mix(theme.sky, [30, 28, 72], 0.82)), Math.min(1, nightAmt))
      .lerp(tmpC.set(mix(skyDay, [255, 150, 116], 0.6)), Math.min(1, duskAmt) * 0.85);
    fog.color.copy(skyColor);
    fog.near = 42 - nightAmt * 8;
    fog.far = 92 - nightAmt * 16;

    const baseGrass = gardenStyle === "wild" ? mix(theme.grass, [110, 170, 125], 0.25) : gardenStyle === "zen" ? mix(theme.grass, [226, 220, 190], 0.3) : theme.grass;
    grassMat.color
      .set(baseGrass)
      .lerp(tmpC.set(mix(baseGrass, [226, 150, 110], 0.32)), Math.min(1, duskAmt) * 0.5)
      .lerp(tmpC.set(mix(theme.grass, [40, 60, 70], 0.55)), Math.min(1, nightAmt));
    lawnMat.color.set(lighten(baseGrass, 0.12)).lerp(tmpC.set(mix(theme.grass, [80, 110, 110], 0.25)), Math.min(1, nightAmt));

    const wall = currentWorld?.wallColor || DEFAULT_WALL;
    const floor = currentWorld?.floorColor || DEFAULT_FLOOR;
    wallMat.color
      .set(wall)
      .lerp(tmpC.set(mix(wall, [255, 190, 160], 0.3)), Math.min(1, duskAmt) * 0.5)
      .lerp(tmpC.set(mix(wall, [120, 120, 170], 0.3)), Math.min(1, nightAmt) * 0.9);
    trimMat.color.set(lighten(wall, 0.55)).lerp(tmpC.set("#E6E2F2"), Math.min(1, nightAmt) * 0.9);
    accentMat.color.set(theme.accent);
    for (const f of floors) {
      const base = ZONE_FLOOR_COLOR[f.zone] || floor;
      const mixed = mix(base, hexToRgb(floor), 0.35);
      floorMats[f.zone].color
        .set(mixed)
        .lerp(tmpC.set(mix(mixed, [255, 208, 178], 0.25)), Math.min(1, duskAmt) * 0.5)
        .lerp(tmpC.set(mix(mixed, [110, 105, 150], 0.3)), Math.min(1, nightAmt) * 0.9);
    }

    // 3. lights
    const cloudDim = w === "cloudy" ? 1 - wD * 0.16 : 1;
    hemi.color
      .set(lighten(theme.sky, 0.25))
      .lerp(tmpC.set("#FFC099"), Math.min(1, duskAmt) * 0.55)
      .lerp(tmpC.set("#8E96D8"), Math.min(1, nightAmt) * 0.92);
    hemi.groundColor.set(baseGrass).lerp(tmpC.set("#3E4660"), Math.min(1, nightAmt) * 0.9);
    hemi.intensity = B(1.35, 1.0, 0.74) * cloudDim;
    ambient.intensity = B(0.28, 0.24, 0.2);
    fill.intensity = B(0.55, 0.75, 0.3) * cloudDim;
    fill.color.set(theme.accent).lerp(tmpC.set("#FFB38A"), Math.min(1, duskAmt) * 0.7).lerp(tmpC.set("#8E96D8"), Math.min(1, nightAmt) * 0.9);

    let orbitT: number;
    if (w === "stars") orbitT = 1;
    else if (phase < 0.69) orbitT = Math.max(0, phase) / 0.69;
    else if (phase < 0.92) orbitT = 1;
    else orbitT = 0;
    const ob = orbitT * Math.PI;
    const sunO = Math.sin(ob);
    const bx = Math.cos(ob) * 26;
    const by = 8 + 24 * sunO;
    const bz = 13 - 4 * sunO;
    sunLight.position.set(bx * (1 - wN) - 14 * wN, by * (1 - wN) + 26 * wN, bz * (1 - wN) + 12 * wN);
    cSun
      .set("#FFF3DF")
      .lerp(tmpC.set("#FFAE76"), Math.min(1, duskAmt + (wD > 0.5 && w !== "stars" ? (1 - sunO) * 0.35 : 0)) * 0.85)
      .lerp(tmpC.set("#B4C8FF"), Math.min(1, nightAmt) * 0.94);
    sunLight.color.copy(cSun);
    sunLight.intensity = B(2.2, 1.7, 0.62) * cloudDim;

    // 4. sky dressing: sun, moon, clouds, petals, stars
    sun.position.set(Math.cos(ob) * 30, 5 + 31 * sunO, -36);
    sunHalo.position.copy(sun.position);
    const sunVis = wN < 0.86 && w !== "stars";
    sun.visible = sunVis;
    sunHalo.visible = sunVis;
    sunMat.color.set("#FFF3D0").lerp(tmpC.set("#FF9E6E"), Math.max(0, 1 - sunO) * 0.8);
    sunMat.opacity = (w === "cloudy" ? 0.55 : 0.95) * (1 - wN * 0.6);
    (sunHalo.material as THREE.MeshBasicMaterial).opacity = 0.28 * Math.max(0, 1 - wN);
    moon.visible = wN > 0.2;
    moonMat.opacity = Math.min(1, wN) * 0.95;
    moon.position.set(15 + Math.sin(time * 0.01) * 0.6, 27, -37);
    cCloud.set(w === "cloudy" ? "#F1F2F8" : "#FFFFFF").lerp(tmpC.set("#FFC9B6"), Math.min(1, duskAmt) * 0.75).lerp(tmpC.set("#5E66A2"), Math.min(1, nightAmt) * 0.92);
    cloudMat.color.copy(cCloud);
    cloudMat.opacity = 0.92 - Math.min(1, nightAmt) * 0.34 - (w === "cloudy" ? 0.04 : 0);
    const cloudCount = Math.min(cloudCap(), w === "cloudy" ? clouds.length : w === "stars" ? 3 : 4);
    for (let i = 0; i < clouds.length; i++) {
      const c = clouds[i];
      c.g.visible = i < cloudCount;
      if (!c.g.visible) continue;
      let x = c.g.position.x + c.speed * dt;
      if (x > c.x0 + c.range / 2) x = c.x0 - c.range / 2;
      c.g.position.x = x;
      c.g.position.y = c.y + Math.sin(time * 0.25 + i) * 0.3;
    }
    petals.visible = w === "petals";
    starMat.opacity = Math.min(1, Math.max(0, nightAmt * 1.05)) * (0.78 + Math.sin(time * 1.7) * 0.16);
    stars.visible = nightAmt > 0.1;
    if (stars.visible) stars.rotation.y = time * 0.006;
    if (petals.visible) {
      petalMat.opacity = 0.95 - Math.min(1, nightAmt) * 0.25;
      const arr = petalGeo.attributes.position.array as Float32Array;
      const activePetals = Math.min(PETAL_COUNT, petalGeo.drawRange.count);
      for (let i = 0; i < activePetals; i++) {
        const fall = petalSeed[i * 4];
        const ph = petalSeed[i * 4 + 1];
        let y = arr[i * 3 + 1] - fall * dt;
        if (y < 0.05) y += 13;
        arr[i * 3 + 1] = y;
        arr[i * 3] += (Math.sin(time * 0.9 + ph) * 0.55 + 0.25) * dt;
        if (arr[i * 3 + 2] > 19.5) arr[i * 3 + 2] = -9;
        if (arr[i * 3] > 23) arr[i * 3] = -23;
      }
      petalGeo.attributes.position.needsUpdate = true;
    }
    cWater.set("#93D3EC").lerp(tmpC.set("#F2B2A6"), Math.min(1, duskAmt) * 0.55).lerp(tmpC.set("#5E86B8"), Math.min(1, nightAmt) * 0.9);
    waterMat.color.copy(cWater);
    waterMat.emissive.set("#7CC8E8").lerp(tmpC.set("#FFB287"), Math.min(1, duskAmt) * 0.4).lerp(tmpC.set("#3C5C9A"), Math.min(1, nightAmt) * 0.9);
    waterMat.emissiveIntensity = 0.12 + Math.sin(time * 1.4) * 0.04;
    for (let i = 0; i < ripples.length; i++) {
      const r = ripples[i];
      const kk = ((time * 0.35 + i * 0.37) % 1);
      r.scale.setScalar(0.5 + kk * 3.2);
      (r.material as THREE.MeshBasicMaterial).opacity = 0.42 * (1 - kk);
      r.position.y = 0.1;
    }
    for (const kk of kois) {
      kk.a += kk.speed * dt;
      kk.mesh.position.set(Math.cos(kk.a) * kk.r * 1.0 - 0.35, 0.05, Math.sin(kk.a) * kk.r * 0.7 - 0.15);
      tmp.set(Math.cos(kk.a + 0.1) * kk.r, 0, Math.sin(kk.a + 0.1) * kk.r * 0.7);
      tmp.sub(kk.mesh.position);
      kk.mesh.rotation.y = Math.atan2(-tmp.x, -tmp.z) + Math.PI;
      kk.mesh.visible = true;
    }

    // 5. decor lamps, fireflies, wind & pinwheel
    decor.setNight(wN, wK);
    decor.update(dt, time);
  };

  const updateGarden = (plots: GardenPlot[]) => {
    for (const p of plots) {
      const rt = plotsRuntime[p.id];
      if (rt) rebuildCrops(rt, p);
    }
  };

  const setQuality = (q: GraphicsQuality) => {
    if (quality === q) return;
    quality = q;
    configuredShadow();
    decor.setQuality(q);
    applyParticlesQuality();
  };

  const dispose = () => {
    scene.remove(group);
    disposeTree(group);
    [groundGeo].forEach((g) => g.dispose());
    petalGeo.dispose();
    starGeo.dispose();
    petalTex.dispose();
    starTex.dispose();
    scene.background = null;
    scene.fog = null;
  };

  return { group, cameraColliders, applyWorld, updateGarden, setQuality, update, dispose };
}

/** small capsule mesh helper kept local to avoid circular imports in the environment */
function capsuleLocal(r: number, len: number, color: string): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.CapsuleGeometry(r, len, 4, 8), mat(color));
  return m;
}
