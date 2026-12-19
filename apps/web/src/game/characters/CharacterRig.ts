import * as THREE from "three";
import type { CharacterAnimation, CharacterLook, EquippedGift, ExpressionStyle, ShoesStyle } from "@little-us/types";
import { DEFAULT_LOOK } from "@little-us/shared";
import { at, box, capsule, cone, cyl, darken, disposeTree, heartMesh, lighten, mat, rbox, sph, torus, type MatOpts } from "../utils";

export interface CharacterRig {
  root: THREE.Group;
  /** Approximate standing height in world units (before body-type scale). */
  height: number;
  /**
   * Procedural, blend-driven animation. `speed` (world units/s) drives stride phase so steps
   * stay in sync with ground travel; `turn` (rad/s) adds lean/sway.
   */
  update: (anim: CharacterAnimation, time: number, dt: number, speed?: number, turn?: number) => void;
  dispose: () => void;
}

// ── Proportions (feet on y = 0, character faces +z) ──────────────────────────
const HIP_Y = 0.63;
const THIGH_LEN = 0.27;
const SHIN_LEN = 0.25;
const LEG_X = 0.105;
const SHOULDER_Y = 0.34;
const SHOULDER_X = 0.262;
const HEAD_Y = 0.78;
const UPPER_ARM = 0.17;
const LOWER_ARM = 0.17;
const REST_ARM_Z = 0.17;
const WALK_STRIDE = 1.85;
const RUN_STRIDE = 2.6;

const DARK = "#3B2C38";
const MOUTH = "#C4637A";
const BLUSH = "#FF8FAE";
const HAIR_ROUGH = 0.6;

type MouthKind = "smile" | "blush" | "joy" | "pout" | "sleepy" | "wink";

interface SwayRef {
  group: THREE.Group;
  baseX: number;
  baseZ: number;
  ampX: number;
  ampZ: number;
  phase: number;
  speedFactor: number;
}

function clampNum(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function blendHex(a: string, b: string, t: number): string {
  return `#${new THREE.Color(a).lerp(new THREE.Color(b), t).getHexString()}`;
}

function hashStr(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h % 1000) / 100;
}

/** Rounded hair lock: origin at root, hangs down -y and tilts with rx/rz. */
function lock(parent: THREE.Object3D, x: number, y: number, z: number, len: number, r: number, rx: number, rz: number, color: string, opts: MatOpts = {}): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.set(rx, 0, rz);
  const o = { ...opts, rough: opts.rough ?? HAIR_ROUGH };
  g.add(at(sph(r, color, { ...o, ws: 10, hs: 8 }), 0, 0, 0));
  g.add(at(capsule(r, len, color, { ...o, cap: 4, rad: 9 }), 0, -(len / 2 + r * 0.45), 0));
  parent.add(g);
  return g;
}

export function createCharacterRig(lookInput: Partial<CharacterLook> | null | undefined, equipped: EquippedGift[] = []): CharacterRig {
  const look: CharacterLook = { ...DEFAULT_LOOK, ...(lookInput || {}) } as CharacterLook;
  const couple = Boolean(look.coupleOutfit);
  const coupleColor = look.coupleColor || "#F8DCE8";
  const skin = look.skinColor || DEFAULT_LOOK.skinColor;
  const skinShade = darken(skin, 0.1);
  const hairColor = look.hairColor || DEFAULT_LOOK.hairColor;
  const hairLight = lighten(hairColor, 0.2);
  const top = couple ? coupleColor : look.topColor || DEFAULT_LOOK.topColor;
  const bottom = couple ? blendHex(look.bottomColor || DEFAULT_LOOK.bottomColor, coupleColor, 0.5) : look.bottomColor || DEFAULT_LOOK.bottomColor;
  const shoes = look.shoesColor || DEFAULT_LOOK.shoesColor;
  const topStyle = look.topStyle || "sweater";
  const bottomStyle = look.bottomStyle || "pants";
  const shoeStyle: ShoesStyle = look.shoesStyle || "sneakers";
  const scale = look.bodyType === "petite" ? 0.9 : look.bodyType === "tall" ? 1.1 : 1.0;
  const headScale = look.bodyType === "petite" ? 1.07 : look.bodyType === "tall" ? 0.95 : 1.0;
  const isDress = topStyle === "dress";
  const skirtish = isDress || bottomStyle === "skirt";
  const legWear = bottomStyle === "pants" || topStyle === "pajamas" || topStyle === "seasonal";

  const root = new THREE.Group();
  root.name = "character";
  root.scale.setScalar(scale);
  const body = new THREE.Group();
  root.add(body);
  const swayRefs: SwayRef[] = [];

  // ── Legs, shoes ────────────────────────────────────────────────────────────
  const makeShoe = (side: number): THREE.Group => {
    const g = new THREE.Group();
    if (shoeStyle === "boots") {
      g.add(at(rbox(0.165, 0.05, 0.285, 0.02, darken(shoes, 0.38)), 0, -0.085, 0.035));
      g.add(at(rbox(0.15, 0.115, 0.255, 0.046, shoes), 0, -0.036, 0.03));
      g.add(at(cyl(0.088, 0.1, 0.22, shoes, { seg: 16 }), 0, 0.07, -0.008));
      g.add(at(torus(0.1, 0.024, lighten(shoes, 0.35), { ts: 18 }), 0, 0.18, -0.008, Math.PI / 2));
      g.add(at(rbox(0.13, 0.045, 0.09, 0.02, darken(shoes, 0.3)), 0, -0.07, -0.065));
      g.add(at(rbox(0.055, 0.038, 0.022, 0.01, "#F4CE7A", { metal: 0.5, rough: 0.35 }), side * 0.084, 0.075, 0.0));
      g.add(at(rbox(0.085, 0.018, 0.02, 0.008, lighten(shoes, 0.3)), 0, 0.02, 0.12));
    } else if (shoeStyle === "maryjanes") {
      g.add(at(rbox(0.155, 0.04, 0.268, 0.018, darken(shoes, 0.22)), 0, -0.088, 0.035));
      g.add(at(rbox(0.145, 0.088, 0.245, 0.044, shoes), 0, -0.047, 0.03));
      g.add(at(rbox(0.152, 0.028, 0.032, 0.012, lighten(shoes, 0.28)), 0, -0.004, 0.068));
      g.add(at(sph(0.023, "#F4CE7A", { metal: 0.6, rough: 0.3 }), side * 0.06, -0.008, 0.074));
      g.add(at(rbox(0.06, 0.035, 0.02, 0.01, "#FFFFFF"), 0, -0.05, 0.14));
    } else if (shoeStyle === "slippers") {
      g.add(at(rbox(0.16, 0.045, 0.275, 0.022, darken(shoes, 0.16)), 0, -0.085, 0.04));
      g.add(at(rbox(0.148, 0.022, 0.255, 0.011, lighten(shoes, 0.45)), 0, -0.057, 0.04));
      const fluff = at(sph(0.088, lighten(shoes, 0.3), { ws: 14, hs: 10 }), 0, -0.03, 0.105);
      fluff.scale.set(1.08, 0.56, 0.82);
      g.add(fluff);
      for (const s of [-1, 1]) {
        const ear = at(sph(0.04, lighten(shoes, 0.3)), s * 0.052, 0.02, 0.085);
        ear.scale.set(0.8, 1.15, 0.6);
        g.add(ear);
        g.add(at(sph(0.012, DARK, { basic: true }), 0.032 * s, -0.018, 0.168));
      }
    } else {
      g.add(at(rbox(0.158, 0.045, 0.28, 0.02, "#FFFFFF"), 0, -0.088, 0.035));
      g.add(at(rbox(0.148, 0.09, 0.25, 0.044, shoes), 0, -0.043, 0.03));
      const toe = at(sph(0.062, "#FFFFFF"), 0, -0.05, 0.135);
      toe.scale.set(1.02, 0.74, 0.78);
      g.add(toe);
      g.add(at(rbox(0.082, 0.022, 0.1, 0.01, lighten(shoes, 0.35)), 0, 0.004, 0.042, -0.28, 0, 0));
      g.add(at(rbox(0.084, 0.014, 0.017, 0.006, "#FFFFFF"), 0, 0.001, 0.078, -0.25, 0, 0));
      g.add(at(rbox(0.084, 0.014, 0.017, 0.006, "#FFFFFF"), 0, 0.012, 0.103, -0.25, 0, 0));
      g.add(at(rbox(0.062, 0.05, 0.026, 0.012, lighten(shoes, 0.4)), 0, 0.0, -0.098));
      g.add(at(rbox(0.014, 0.034, 0.115, 0.007, lighten(shoes, 0.55)), side * 0.074, -0.04, 0.035));
    }
    return g;
  };

  const buildLeg = (side: number): { leg: THREE.Group; knee: THREE.Group; foot: THREE.Group } => {
    const leg = new THREE.Group();
    leg.position.set(side * LEG_X, HIP_Y, 0);
    body.add(leg);
    const thighColor = legWear ? bottom : skin;
    const shinColor = legWear ? bottom : skin;
    const thigh = at(capsule(0.078, THIGH_LEN - 0.145, thighColor, { cap: 4, rad: 10 }), 0, -THIGH_LEN / 2, 0);
    thigh.scale.set(1, 1, 0.94);
    leg.add(thigh);
    if (bottomStyle === "shorts" && !isDress) {
      leg.add(at(cyl(0.098, 0.106, 0.16, bottom, { seg: 16 }), 0, -0.075, 0));
      leg.add(at(torus(0.105, 0.014, lighten(bottom, 0.3), { ts: 18 }), 0, -0.152, 0, Math.PI / 2));
    }
    if (bottomStyle === "pants" && topStyle !== "overalls") {
      // subtle side seam stripe
      leg.add(at(box(0.012, 0.22, 0.03, lighten(bottom, 0.22)), side * 0.076, -0.135, 0));
    }
    const knee = new THREE.Group();
    knee.position.set(0, -THIGH_LEN, 0);
    leg.add(knee);
    knee.add(at(sph(0.074, legWear ? bottom : skin, { ws: 14, hs: 10 }), 0, 0, 0.006));
    const shin = at(capsule(0.062, SHIN_LEN - 0.125, shinColor, { cap: 4, rad: 10 }), 0, -SHIN_LEN / 2, 0);
    shin.scale.set(1, 1, 0.94);
    knee.add(shin);
    if (legWear && topStyle !== "seasonal") {
      knee.add(at(torus(0.068, 0.018, lighten(bottom, 0.25), { ts: 16 }), 0, -SHIN_LEN + 0.03, 0, Math.PI / 2));
    }
    if (!legWear && shoeStyle !== "boots") {
      const sockH = bottomStyle === "shorts" ? 0.13 : 0.1;
      knee.add(at(cyl(0.07, 0.074, sockH, "#FFF9F5", { seg: 14 }), 0, -SHIN_LEN + sockH / 2 + 0.01, 0));
      knee.add(at(torus(0.071, 0.012, lighten(bottom, 0.4), { ts: 14 }), 0, -SHIN_LEN + sockH + 0.008, 0, Math.PI / 2));
    }
    if (shoeStyle === "boots" && !legWear) {
      knee.add(at(cyl(0.072, 0.08, 0.13, "#FFF9F5", { seg: 14 }), 0, -SHIN_LEN + 0.11, 0));
    }
    const foot = new THREE.Group();
    foot.position.set(0, -SHIN_LEN, 0);
    knee.add(foot);
    const shoe = makeShoe(side);
    // tiny outward toe angle for a natural stance
    shoe.rotation.y = side * 0.06;
    foot.add(shoe);
    return { leg, knee, foot };
  };

  const legL = buildLeg(-1);
  const legR = buildLeg(1);

  // ── Hips, bottom garment ──────────────────────────────────────────────────
  const hips = new THREE.Group();
  hips.position.y = HIP_Y;
  body.add(hips);
  if (isDress) {
    // dress skirt is attached to the torso below
  } else if (bottomStyle === "skirt") {
    const skirt = at(cyl(0.218, 0.365, 0.36, bottom, { seg: 26 }), 0, -0.055, 0);
    skirt.scale.z = 0.9;
    hips.add(skirt);
    const hem = at(torus(0.36, 0.022, lighten(bottom, 0.35), { ts: 28 }), 0, -0.23, 0, Math.PI / 2);
    hem.scale.z = 0.9;
    hips.add(hem);
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      const pleat = at(box(0.02, 0.3, 0.022, darken(bottom, 0.07)), Math.cos(a) * 0.293, -0.065, Math.sin(a) * 0.264);
      pleat.rotation.set(0, -a, -0.16 * Math.cos(a));
      hips.add(pleat);
    }
  } else {
    const pelvis = at(cyl(0.214, 0.24, 0.17, bottom, { seg: 20 }), 0, -0.025, 0);
    pelvis.scale.z = 0.86;
    hips.add(pelvis);
    const belt = at(torus(0.218, 0.022, darken(bottom, 0.14), { ts: 24 }), 0, 0.035, 0, Math.PI / 2);
    belt.scale.z = 0.86;
    hips.add(belt);
    if (bottomStyle === "pants") {
      hips.add(at(box(0.02, 0.1, 0.012, darken(bottom, 0.12)), 0, -0.04, 0.188));
    }
  }
  // ── Torso & top garment ────────────────────────────────────────────────────
  const torso = new THREE.Group();
  torso.position.set(0, HIP_Y, 0);
  body.add(torso);
  const torsoBelly = at(cyl(0.185, 0.224, 0.34, top, { seg: 24 }), 0, 0.15, 0);
  torsoBelly.scale.z = 0.85;
  torso.add(torsoBelly);
  const torsoChest = at(sph(0.2, top, { ws: 20, hs: 14 }), 0, 0.29, 0);
  torsoChest.scale.set(1.02, 0.8, 0.84);
  torso.add(torsoChest);
  torso.add(at(cyl(0.076, 0.084, 0.13, skinShade, { seg: 14 }), 0, 0.43, 0));
  const zFront = 0.186;
  const cream = "#FFF8F2";
  const gold = "#F4CE7A";

  if (topStyle === "dress") {
    const skirt = at(cyl(0.205, 0.395, 0.42, top, { seg: 28 }), 0, -0.18, 0);
    skirt.scale.z = 0.92;
    torso.add(skirt);
    const layer = at(cyl(0.24, 0.385, 0.2, lighten(top, 0.22), { seg: 28 }), 0, -0.255, 0);
    layer.scale.z = 0.92;
    torso.add(layer);
    const hem = at(torus(0.39, 0.024, lighten(top, 0.5), { ts: 30 }), 0, -0.385, 0, Math.PI / 2);
    hem.scale.z = 0.92;
    torso.add(hem);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const pleat = at(box(0.02, 0.36, 0.022, darken(top, 0.07)), Math.cos(a) * 0.318, -0.195, Math.sin(a) * 0.292);
      pleat.rotation.set(0, -a, -0.2 * Math.cos(a));
      torso.add(pleat);
    }
    const sash = at(torus(0.207, 0.03, cream, { ts: 26 }), 0, 0.035, 0, Math.PI / 2);
    sash.scale.z = 0.87;
    torso.add(sash);
    // waist bow at the back
    for (const s of [-1, 1]) {
      const loop = at(sph(0.075, "#F4A6C0"), s * 0.085, 0.035, -0.19);
      loop.scale.set(1.1, 0.78, 0.45);
      torso.add(loop);
    }
    torso.add(at(sph(0.04, "#E98FAE"), 0, 0.035, -0.21));
    torso.add(at(heartMesh(0.085, "#FFFFFF", 0.035), 0, 0.255, zFront));
    for (const s of [-1, 1]) {
      const collar = at(sph(0.078, "#FFFFFF"), s * 0.072, 0.39, 0.105);
      collar.scale.set(1.1, 0.42, 0.72);
      torso.add(collar);
    }
    torso.add(at(torus(0.1, 0.026, "#FFFFFF", { ts: 20 }), 0, 0.4, 0.02, Math.PI / 2));
  } else if (topStyle === "sweater") {
    const hem = at(torus(0.222, 0.032, lighten(top, 0.28), { ts: 26 }), 0, 0.005, 0, Math.PI / 2);
    hem.scale.z = 0.85;
    torso.add(hem);
    const collar = at(torus(0.108, 0.036, lighten(top, 0.35), { ts: 22 }), 0, 0.405, 0, Math.PI / 2);
    collar.scale.z = 0.84;
    torso.add(collar);
    const stripe = at(torus(0.201, 0.016, lighten(top, 0.24), { ts: 26 }), 0, 0.15, 0, Math.PI / 2);
    stripe.scale.z = 0.85;
    torso.add(stripe);
    torso.add(at(box(0.022, 0.21, 0.02, lighten(top, 0.28)), 0, 0.18, 0.178));
    for (let i = 0; i < 4; i++) torso.add(at(sph(0.014, lighten(top, 0.4)), 0.045, 0.26 - i * 0.05, 0.182));
    torso.add(at(heartMesh(0.075, lighten(top, 0.55), 0.03), -0.09, 0.2, 0.176));
  } else if (topStyle === "tee") {
    const hem = at(torus(0.2, 0.017, lighten(top, 0.32), { ts: 24 }), 0, 0.012, 0, Math.PI / 2);
    hem.scale.z = 0.85;
    torso.add(hem);
    const collar = at(torus(0.1, 0.03, lighten(top, 0.45), { ts: 22 }), 0, 0.405, 0, Math.PI / 2);
    collar.scale.z = 0.84;
    torso.add(collar);
    torso.add(at(heartMesh(0.145, lighten(top, 0.6), 0.035), 0, 0.19, zFront - 0.006));
    torso.add(at(sph(0.03, lighten(top, 0.75), { ws: 10, hs: 8 }), -0.07, 0.16, zFront - 0.004));
  } else if (topStyle === "hoodie") {
    const hood = at(sph(0.17, darken(top, 0.05)), 0, 0.365, -0.125);
    hood.scale.set(1.32, 0.72, 0.82);
    torso.add(hood);
    torso.add(at(rbox(0.115, 0.08, 0.16, 0.04, darken(top, 0.1)), 0, 0.42, 0.03));
    torso.add(at(rbox(0.27, 0.115, 0.05, 0.028, lighten(top, 0.16)), 0, 0.06, zFront - 0.012));
    torso.add(at(box(0.11, 0.016, 0.014, darken(top, 0.12)), 0, 0.085, zFront + 0.016));
    for (const s of [-1, 1]) {
      torso.add(at(box(0.016, 0.15, 0.016, cream), s * 0.052, 0.3, zFront - 0.004, 0, 0, s * 0.07));
      torso.add(at(sph(0.02, lighten(top, 0.4)), s * 0.057, 0.225, zFront - 0.002));
    }
    const hem = at(torus(0.22, 0.033, lighten(top, 0.24), { ts: 26 }), 0, 0.005, 0, Math.PI / 2);
    hem.scale.z = 0.86;
    torso.add(hem);
    torso.add(at(heartMesh(0.07, lighten(top, 0.55), 0.025), 0.1, 0.295, zFront - 0.002));
  } else if (topStyle === "cardigan") {
    torso.add(at(rbox(0.115, 0.345, 0.035, 0.02, cream), 0, 0.19, zFront - 0.006));
    for (const s of [-1, 1]) {
      torso.add(at(rbox(0.024, 0.34, 0.026, 0.011, lighten(top, 0.28)), s * 0.066, 0.19, zFront + 0.004));
      torso.add(at(rbox(0.075, 0.155, 0.03, 0.015, lighten(top, 0.3)), s * 0.083, 0.315, zFront - 0.03, 0.22, 0, -s * 0.34));
      torso.add(at(rbox(0.088, 0.075, 0.022, 0.012, darken(top, 0.06)), s * 0.135, 0.09, zFront - 0.022, 0, s * 0.35, 0));
    }
    for (let i = 0; i < 4; i++) torso.add(at(sph(0.02, "#E7B7C8", { rough: 0.4 }), 0.038, 0.295 - i * 0.075, zFront + 0.016));
    const hem = at(torus(0.222, 0.03, lighten(top, 0.26), { ts: 26 }), 0, 0.004, 0, Math.PI / 2);
    hem.scale.z = 0.86;
    torso.add(hem);
    torso.add(at(heartMesh(0.065, "#E7B7C8", 0.025), -0.12, 0.27, zFront - 0.012));
  } else if (topStyle === "overalls") {
    torso.add(at(rbox(0.245, 0.225, 0.055, 0.028, bottom), 0, 0.2, zFront - 0.012));
    for (const s of [-1, 1]) {
      torso.add(at(rbox(0.044, 0.23, 0.032, 0.014, bottom), s * 0.102, 0.315, 0.135, 0.38, 0, 0));
      torso.add(at(rbox(0.044, 0.16, 0.03, 0.012, bottom), s * 0.102, 0.345, -0.125, -0.3, 0, 0));
      torso.add(at(sph(0.024, gold, { metal: 0.45, rough: 0.35 }), s * 0.098, 0.29, zFront + 0.025));
    }
    torso.add(at(rbox(0.125, 0.014, 0.016, 0.006, lighten(bottom, 0.35)), 0, 0.245, zFront + 0.02));
    torso.add(at(heartMesh(0.105, lighten(bottom, 0.5), 0.03), 0, 0.155, zFront + 0.022));
    torso.add(at(rbox(0.2, 0.02, 0.03, 0.01, lighten(bottom, 0.25)), 0, 0.088, zFront - 0.005));
  } else if (topStyle === "pajamas") {
    const trim = lighten(top, 0.55);
    torso.add(at(rbox(0.038, 0.35, 0.022, 0.01, trim), 0, 0.2, zFront + 0.002));
    for (const s of [-1, 1]) {
      torso.add(at(rbox(0.072, 0.15, 0.026, 0.012, trim), s * 0.078, 0.36, zFront - 0.022, 0.24, 0, -s * 0.32));
    }
    for (let i = 0; i < 3; i++) torso.add(at(sph(0.021, darken(top, 0.28), { rough: 0.4 }), 0, 0.305 - i * 0.09, zFront + 0.018));
    torso.add(at(rbox(0.09, 0.08, 0.022, 0.012, trim), 0.1, 0.255, zFront - 0.015, 0, 0.28, 0));
    torso.add(at(heartMesh(0.05, darken(top, 0.16), 0.02), 0.105, 0.25, zFront + 0.008));
    const hem = at(torus(0.22, 0.024, trim, { ts: 26 }), 0, 0.005, 0, Math.PI / 2);
    hem.scale.z = 0.86;
    torso.add(hem);
  } else if (topStyle === "summer") {
    const trim = lighten(top, 0.45);
    for (const s of [-1, 1]) {
      torso.add(at(rbox(0.036, 0.17, 0.024, 0.012, trim), s * 0.102, 0.38, 0.105, 0.22, 0, s * 0.12));
      const frill = at(sph(0.086, trim), s * 0.225, 0.33, 0);
      frill.scale.set(0.9, 0.45, 0.9);
      torso.add(frill);
    }
    const belt = at(torus(0.209, 0.025, lighten(top, 0.18), { ts: 26 }), 0, 0.085, 0, Math.PI / 2);
    belt.scale.z = 0.86;
    torso.add(belt);
    torso.add(at(sph(0.03, gold, { metal: 0.25, rough: 0.5 }), 0, 0.085, zFront - 0.01));
    const neckline = at(torus(0.07, 0.026, trim, { ts: 18, arc: Math.PI }), 0, 0.4, 0.11, 0.5, 0, Math.PI);
    torso.add(neckline);
    // little daisy print
    for (const [fx, fy, fs, fc] of [[-0.075, 0.25, 0.032, "#FFF6C8"], [0.085, 0.185, 0.028, "#FFFFFF"], [-0.03, 0.15, 0.024, lighten(top, 0.55)]] as [number, number, number, string][]) {
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        torso.add(at(sph(fs * 0.62, fc, { ws: 8, hs: 6 }), fx + Math.cos(a) * fs, fy + Math.sin(a) * fs, zFront + 0.004));
      }
      torso.add(at(sph(fs * 0.5, "#F7C948", { ws: 8, hs: 6 }), fx, fy, zFront + 0.01));
    }
    const hem = at(torus(0.22, 0.02, trim, { ts: 24 }), 0, 0.005, 0, Math.PI / 2);
    hem.scale.z = 0.86;
    torso.add(hem);
  } else {
    // seasonal — cozy winter coat with faux-fur trim, toggles and scarf
    const coat = at(cyl(0.208, 0.252, 0.37, top, { seg: 24 }), 0, 0.175, 0);
    coat.scale.z = 0.88;
    torso.add(coat);
    const furCollar = at(torus(0.152, 0.052, cream, { ts: 24 }), 0, 0.415, 0, Math.PI / 2);
    furCollar.scale.z = 0.82;
    torso.add(furCollar);
    const furHem = at(torus(0.247, 0.04, cream, { ts: 28 }), 0, 0.005, 0, Math.PI / 2);
    furHem.scale.z = 0.88;
    torso.add(furHem);
    torso.add(at(rbox(0.04, 0.36, 0.02, 0.01, lighten(top, 0.35)), 0, 0.2, zFront + 0.022));
    for (let i = 0; i < 3; i++) {
      torso.add(at(rbox(0.095, 0.022, 0.024, 0.01, cream), 0, 0.3 - i * 0.095, zFront + 0.036));
      torso.add(at(sph(0.026, "#8A6A58", { rough: 0.5 }), 0, 0.3 - i * 0.095, zFront + 0.05));
    }
    torso.add(at(heartMesh(0.075, couple ? "#FFFFFF" : "#F4A6C0", 0.03), -0.105, 0.24, zFront + 0.03));
    const scarfCol = couple ? lighten(coupleColor, 0.45) : "#E8DDF8";
    const scarf = at(torus(0.113, 0.034, scarfCol, { ts: 22 }), 0, 0.42, 0, Math.PI / 2);
    scarf.scale.z = 0.86;
    torso.add(scarf);
    torso.add(at(rbox(0.078, 0.23, 0.042, 0.022, scarfCol), 0.085, 0.3, zFront + 0.01, 0.12, 0, -0.1));
    for (let i = 0; i < 3; i++) torso.add(at(box(0.014, 0.05, 0.02, darken(scarfCol, 0.12)), 0.045 + i * 0.035, 0.175, zFront + 0.025, 0.12, 0, -0.1));
  }
  if (couple && topStyle !== "seasonal" && topStyle !== "dress") {
    torso.add(at(heartMesh(0.075, "#FFF3C4", 0.03, { rough: 0.35 }), -0.105, 0.27, zFront + 0.012));
  }

  // ── Arms & hands ──────────────────────────────────────────────────────────
  const sleeveKind: "long" | "short" | "puff" | "none" | "coat" =
    topStyle === "dress" ? "puff" :
    topStyle === "tee" || topStyle === "overalls" ? "short" :
    topStyle === "summer" ? "none" :
    topStyle === "seasonal" ? "coat" : "long";

  const buildArm = (side: number) => {
    const arm = new THREE.Group();
    arm.position.set(side * SHOULDER_X, SHOULDER_Y, 0);
    torso.add(arm);
    const upperColor = sleeveKind === "none" ? skin : top;
    const foreColor = sleeveKind === "long" || sleeveKind === "coat" ? top : skin;
    const upperR = sleeveKind === "coat" ? 0.09 : sleeveKind === "none" ? 0.058 : 0.079;
    const foreR = sleeveKind === "coat" ? 0.082 : sleeveKind === "none" ? 0.054 : sleeveKind === "long" ? 0.072 : 0.058;
    if (sleeveKind === "puff") {
      const puff = at(sph(0.108, top), 0, -0.03, 0);
      puff.scale.set(1.04, 0.9, 0.98);
      arm.add(puff);
    } else if (sleeveKind === "short" || sleeveKind === "coat") {
      const cap = at(sph(sleeveKind === "coat" ? 0.098 : 0.094, top), 0, -0.025, 0);
      cap.scale.set(1, 0.92, 0.95);
      arm.add(cap);
    } else if (sleeveKind === "none") {
      arm.add(at(sph(0.064, skin), 0, -0.01, 0));
      const frill = at(sph(0.076, lighten(top, 0.4)), 0, -0.035, 0);
      frill.scale.set(1.15, 0.42, 1.05);
      arm.add(frill);
    } else {
      arm.add(at(sph(0.095, top), 0, -0.025, 0));
    }
    const upper = at(capsule(upperR, UPPER_ARM - (sleeveKind === "long" || sleeveKind === "coat" ? 0.11 : 0.09), upperColor, { cap: 4, rad: 11 }), 0, -UPPER_ARM / 2, 0);
    upper.scale.set(1, 1, 0.93);
    arm.add(upper);
    if (sleeveKind === "short" || sleeveKind === "puff") {
      arm.add(at(torus(sleeveKind === "puff" ? 0.083 : 0.08, 0.018, lighten(top, 0.32), { ts: 18 }), 0, -0.112, 0, Math.PI / 2));
    }
    const elbow = new THREE.Group();
    elbow.position.set(0, -UPPER_ARM, 0);
    arm.add(elbow);
    const elbowR = sleeveKind === "long" ? 0.072 : sleeveKind === "coat" ? 0.082 : sleeveKind === "none" ? 0.055 : 0.06;
    elbow.add(at(sph(elbowR, foreColor), 0, 0, 0));
    const fore = at(capsule(foreR, LOWER_ARM - 0.105, foreColor, { cap: 4, rad: 11 }), 0, -LOWER_ARM / 2, 0);
    fore.scale.set(1, 1, 0.93);
    elbow.add(fore);
    if (sleeveKind === "long" || sleeveKind === "coat") {
      const cuffCol = sleeveKind === "coat" ? cream : lighten(top, 0.32);
      const cuff = at(torus(sleeveKind === "coat" ? 0.084 : 0.07, sleeveKind === "coat" ? 0.028 : 0.019, cuffCol, { ts: 18 }), 0, -LOWER_ARM + 0.026, 0, Math.PI / 2);
      elbow.add(cuff);
    } else if (sleeveKind === "short") {
      elbow.add(at(torus(0.063, 0.015, lighten(top, 0.45), { ts: 16 }), 0, -0.1, 0, Math.PI / 2));
    }
    const hand = new THREE.Group();
    hand.position.set(0, -LOWER_ARM, 0);
    elbow.add(hand);
    const palm = at(sph(0.058, skin, { ws: 12, hs: 9 }), 0, -0.03, 0);
    palm.scale.set(0.86, 1.02, 0.72);
    hand.add(palm);
    for (let f = 0; f < 4; f++) {
      const len = f === 1 || f === 2 ? 0.036 : 0.03;
      hand.add(at(capsule(0.0145, len, skin, { cap: 3, rad: 6 }), (f - 1.5) * 0.027, -0.078 + Math.abs(f - 1.5) * 0.004, 0.004));
    }
    hand.add(at(capsule(0.018, 0.028, skin, { cap: 3, rad: 6 }), -side * 0.052, -0.04, 0.018, 0.15, 0, -side * 0.55));
    return { arm, elbow, hand };
  };
  const armL = buildArm(-1);
  const armR = buildArm(1);
  // ── Head & face ────────────────────────────────────────────────────────────
  const head = new THREE.Group();
  head.position.set(0, HEAD_Y, 0);
  head.scale.setScalar(headScale);
  torso.add(head);
  const face = at(sph(0.332, skin, { ws: 28, hs: 20 }), 0, 0, 0);
  face.scale.set(1, 0.95, 0.93);
  head.add(face);
  for (const s of [-1, 1]) {
    const ear = at(sph(0.062, skin, { ws: 12, hs: 10 }), s * 0.318, -0.025, -0.005);
    ear.scale.set(0.72, 1.12, 0.72);
    head.add(ear);
    head.add(at(sph(0.025, BLUSH, { transparent: true, opacity: 0.35 }), s * 0.342, -0.025, 0.012));
  }

  const expr: ExpressionStyle = look.expression || "smile";
  const eyeShape = look.eyeShape || "round";
  const eyeColor = look.eyeColor || DEFAULT_LOOK.eyeColor;
  const eyeRoots: { root: THREE.Group; open: THREE.Group; happy: THREE.Mesh; line: THREE.Mesh; side: number }[] = [];

  const buildEye = (side: number) => {
    const root = new THREE.Group();
    root.position.set(side * 0.125, 0.012, 0.282);
    root.rotation.y = side * 0.21;
    head.add(root);

    const open = new THREE.Group();
    const sparkle = eyeShape === "sparkle";
    const eyeScale = eyeShape === "sleepy" ? 0.84 : sparkle ? 1.06 : eyeShape === "round" ? 1.02 : 1;
    const sclera = at(sph(0.061, "#FFFFFF", { rough: 0.32, ws: 16, hs: 12 }), 0, 0, 0);
    sclera.scale.set(0.86, 1.06, 0.32);
    open.add(sclera);
    const iris = at(sph(0.052, eyeColor, { rough: 0.25, ws: 16, hs: 12 }), 0, 0, 0.019);
    iris.scale.set(0.84, 1.05, 0.32);
    open.add(iris);
    const lower = at(sph(0.036, lighten(eyeColor, 0.38), { rough: 0.25, ws: 10, hs: 8 }), 0, -0.02, 0.032);
    lower.scale.set(1, 0.62, 0.24);
    open.add(lower);
    const pupil = at(sph(0.027, darken(eyeColor, 0.62), { rough: 0.2, ws: 10, hs: 8 }), 0, -0.002, 0.045);
    pupil.scale.set(1, 1.12, 0.24);
    open.add(pupil);
    const h1 = at(sph(sparkle ? 0.021 : 0.018, "#FFFFFF", { basic: true, ws: 10, hs: 8 }), 0.018, 0.028, 0.054);
    open.add(h1);
    open.add(at(sph(0.009, "#FFFFFF", { basic: true, ws: 8, hs: 6 }), -0.02, -0.023, 0.052));
    if (sparkle) {
      open.add(at(sph(0.008, "#FFFFFF", { basic: true, ws: 6, hs: 5 }), 0.03, -0.008, 0.053));
      open.add(at(sph(0.006, "#FFFFFF", { basic: true, ws: 6, hs: 5 }), -0.032, 0.012, 0.048));
    }
    const lash = at(torus(0.055, 0.0095, DARK, { arc: Math.PI, ts: 16 }), 0, 0.018, 0.036);
    lash.scale.set(1.12, 1, 0.55);
    open.add(lash);
    open.add(at(box(0.03, 0.014, 0.02, DARK), side * 0.062, 0.032, 0.026, 0, 0, side * -0.42));
    if (eyeShape === "sleepy" || expr === "sleepy") {
      const lid = at(rbox(0.145, 0.06, 0.06, 0.026, skin), 0, 0.052, 0.032);
      open.add(lid);
    }
    open.scale.set(1, eyeScale, 1);
    root.add(open);

    const happyArc = at(torus(0.048, 0.0135, DARK, { arc: Math.PI, ts: 14 }), 0, 0.0, 0.04);
    happyArc.scale.set(1.05, 0.9, 0.5);
    const lineArc = at(torus(0.046, 0.012, DARK, { arc: Math.PI, ts: 14 }), 0, 0.012, 0.04, 0, 0, Math.PI);
    lineArc.scale.set(1.05, 0.8, 0.5);
    root.add(happyArc, lineArc);
    eyeRoots.push({ root, open, happy: happyArc, line: lineArc, side });
  };
  buildEye(-1);
  buildEye(1);

  // Brows
  const brows: { mesh: THREE.Mesh; side: number }[] = [];
  for (const side of [-1, 1]) {
    const brow = rbox(0.092, 0.02, 0.022, 0.009, darken(hairColor, 0.08)) as THREE.Mesh;
    brow.position.set(side * 0.125, 0.132, 0.292);
    brow.rotation.set(0, side * 0.2, side * 0.05);
    head.add(brow);
    brows.push({ mesh: brow, side });
  }

  // Blush + tiny cheek freckles
  const blushList: THREE.Mesh[] = [];
  const blushScale = expr === "blush" ? 1.22 : expr === "pout" ? 1.08 : 0.9;
  for (const side of [-1, 1]) {
    const b = at(sph(0.064, BLUSH, { transparent: true, opacity: 0.5, rough: 0.8 }), side * 0.205, -0.075, 0.248, 0, side * 0.46, 0);
    b.scale.set(1.28 * blushScale, 0.62 * blushScale, 0.22);
    head.add(b);
    blushList.push(b);
    for (let i = 0; i < 3; i++) {
      head.add(at(sph(0.0075, "#FF9DB8", { transparent: true, opacity: 0.6 }), side * (0.172 + i * 0.028), -0.092 + (i % 2) * 0.012, 0.288 - i * 0.006));
    }
  }
  // Nose
  const nose = at(sph(0.02, darken(skin, 0.12), { rough: 0.7 }), 0, -0.045, 0.316);
  nose.scale.set(1, 0.82, 0.7);
  head.add(nose);
  head.add(at(sph(0.008, "#FFFFFF", { transparent: true, opacity: 0.55, basic: true }), -0.008, -0.035, 0.329));

  // Mouths (toggled per expression / animation mood)
  const mouths: Record<MouthKind, THREE.Group> = {} as Record<MouthKind, THREE.Group>;
  const mouthAt = (y: number, z = 0.322) => {
    const g = new THREE.Group();
    g.position.set(0, y, z);
    head.add(g);
    return g;
  };
  {
    const g = mouthAt(-0.072);
    g.add(at(torus(0.038, 0.0105, MOUTH, { ts: 16, rs: 8, arc: Math.PI }), 0, 0, 0, 0, 0, Math.PI));
    mouths.smile = g;
  }
  {
    const g = mouthAt(-0.074);
    g.add(at(torus(0.03, 0.01, MOUTH, { ts: 14, rs: 8, arc: Math.PI }), 0, 0, 0, 0, 0, Math.PI));
    g.add(at(sph(0.014, lighten(MOUTH, 0.3)), 0, -0.032, 0.002));
    mouths.blush = g;
  }
  {
    const g = mouthAt(-0.076);
    g.add(at(torus(0.04, 0.0105, MOUTH, { ts: 16, rs: 8, arc: Math.PI }), 0, 0.004, 0, 0, 0, Math.PI));
    const inner = at(sph(0.03, "#B9536E", { rough: 0.5 }), 0, -0.03, 0.002);
    inner.scale.set(1.12, 0.62, 0.24);
    g.add(inner);
    mouths.wink = g;
  }
  {
    const g = mouthAt(-0.05);
    const inner = at(sph(0.058, "#B9536E", { rough: 0.5 }), 0, -0.058, 0.002);
    inner.scale.set(1.06, 0.72, 0.3);
    g.add(inner);
    const tongue = at(sph(0.032, "#FF9DB3", { rough: 0.6 }), 0, -0.078, 0.016);
    tongue.scale.set(1.08, 0.58, 0.28);
    g.add(tongue);
    g.add(at(torus(0.05, 0.01, MOUTH, { arc: Math.PI, ts: 16 }), 0, -0.018, 0.012, 0, 0, Math.PI));
    mouths.joy = g;
  }
  {
    const g = mouthAt(-0.108);
    g.add(at(torus(0.03, 0.011, MOUTH, { ts: 14, rs: 8, arc: Math.PI }), 0, 0, 0));
    const lip = at(sph(0.022, lighten(MOUTH, 0.25), { rough: 0.6 }), 0, -0.036, 0.006);
    lip.scale.set(1.15, 0.55, 0.4);
    g.add(lip);
    mouths.pout = g;
  }
  {
    const g = mouthAt(-0.088);
    g.add(at(torus(0.02, 0.0105, MOUTH, { ts: 12, rs: 6 }), 0, 0, 0, 0, 0, 0));
    (g.children[0] as THREE.Mesh).scale.set(0.9, 0.65, 0.45);
    mouths.sleepy = g;
  }
  for (const k of Object.keys(mouths) as MouthKind[]) mouths[k].visible = false;

  // ── Hair ───────────────────────────────────────────────────────────────────
  const hair = new THREE.Group();
  head.add(hair);
  const capMat = mat(hairColor, { rough: HAIR_ROUGH });
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.362, 28, 18, 0, Math.PI * 2, 0, Math.PI * 0.62), capMat);
  cap.position.set(0, 0.032, -0.012);
  cap.rotation.x = -0.22;
  hair.add(cap);
  const backShell = at(sph(0.23, hairColor, { rough: HAIR_ROUGH, ws: 20, hs: 14 }), 0, -0.04, -0.145);
  backShell.scale.set(1.12, 0.95, 0.64);
  hair.add(backShell);
  const fringe = at(sph(0.135, hairColor, { rough: HAIR_ROUGH, ws: 18, hs: 12 }), 0, 0.198, 0.242);
  fringe.scale.set(1.56, 0.58, 0.6);
  hair.add(fringe);
  const bangLocks: [number, number, number, number, number][] = [
    [-0.225, 0.225, 0.085, 0.06, 0.24],
    [-0.15, 0.242, 0.115, 0.069, 0.1],
    [-0.06, 0.252, 0.112, 0.067, -0.04],
    [0.028, 0.254, 0.128, 0.07, 0.05],
    [0.118, 0.246, 0.115, 0.069, -0.09],
    [0.198, 0.23, 0.1, 0.064, -0.22],
  ];
  for (const [bx, by, bl, br, bz] of bangLocks) lock(hair, bx, by, 0.252 - Math.abs(bx) * 0.17, bl, br, 0.17, bz, hairColor);
  for (const side of [-1, 1]) {
    lock(hair, side * 0.305, 0.075, 0.09, 0.21, 0.062, 0.02, -side * 0.06, hairColor);
    lock(hair, side * 0.275, 0.175, 0.175, 0.125, 0.058, 0.12, side * 0.12, hairColor);
    // soft highlight streaks on the crown
    const streak = at(capsule(0.017, 0.13, hairLight, { rough: 0.45, cap: 3, rad: 6 }), side * 0.14, 0.33, 0.095, -0.62, 0, -side * 0.85);
    hair.add(streak);
  }

  const style = look.hairStyle || "short";
  const addSway = (g: THREE.Group, ampX: number, ampZ: number, speedFactor: number) => {
    swayRefs.push({ group: g, baseX: g.rotation.x, baseZ: g.rotation.z, ampX, ampZ, phase: (swayRefs.length + hashStr(look.name + style)) * 1.37, speedFactor });
    return g;
  };
  if (style === "short") {
    const nape = at(sph(0.175, hairColor, { rough: HAIR_ROUGH }), 0, -0.05, -0.17);
    nape.scale.set(1.28, 0.82, 0.56);
    hair.add(nape);
    for (const s of [-1, 1]) lock(hair, s * 0.22, 0.02, -0.05, 0.1, 0.065, 0.05, s * 0.55, hairColor);
    lock(hair, 0.02, 0.35, 0.1, 0.1, 0.055, -0.65, 0.2, hairLight);
  } else if (style === "bob") {
    const shell = at(sph(0.245, hairColor, { rough: HAIR_ROUGH }), 0, -0.05, -0.09);
    shell.scale.set(1.24, 1.02, 0.76);
    hair.add(shell);
    for (const s of [-1, 1]) {
      const sideBob = at(sph(0.185, hairColor, { rough: HAIR_ROUGH }), s * 0.25, -0.06, -0.015);
      sideBob.scale.set(0.73, 1.08, 0.94);
      hair.add(sideBob);
      lock(hair, s * 0.252, -0.04, 0.085, 0.2, 0.062, 0.02, -s * 0.04, hairColor);
      const tip = at(sph(0.14, hairColor, { rough: HAIR_ROUGH }), s * 0.235, -0.19, 0.015);
      tip.scale.set(0.75, 0.55, 0.85);
      hair.add(tip);
    }
  } else if (style === "long") {
    const shell = at(sph(0.245, hairColor, { rough: HAIR_ROUGH }), 0, -0.07, -0.15);
    shell.scale.set(1.22, 1.08, 0.68);
    hair.add(shell);
    const cascade = new THREE.Group();
    cascade.position.set(0, 0.04, -0.17);
    hair.add(cascade);
    cascade.add(at(rbox(0.5, 0.82, 0.16, 0.075, hairColor, { rough: HAIR_ROUGH }), 0, -0.5, -0.05));
    const cols: [number, number, number][] = [[-0.2, 0.6, 0.075], [-0.1, 0.7, 0.078], [0, 0.76, 0.08], [0.1, 0.7, 0.078], [0.2, 0.62, 0.075]];
    for (const [cx, cl, cr] of cols) {
      lock(cascade, cx, -0.02, -0.025, cl, cr, 0.03, cx * 0.25, hairColor);
      cascade.add(at(sph(cr * 1.02, hairLight, { rough: 0.5 }), cx, -cl - cr * 0.55, -0.025));
    }
    addSway(cascade, 0.055, 0.025, 0.5);
    for (const s of [-1, 1]) {
      const sideLong = new THREE.Group();
      sideLong.position.set(s * 0.3, -0.02, 0.055);
      hair.add(sideLong);
      lock(sideLong, 0, 0, 0, 0.42, 0.064, 0.03, -s * 0.04, hairColor);
      sideLong.add(at(sph(0.058, hairColor, { rough: HAIR_ROUGH }), s * 0.01, -0.46, 0.02));
      addSway(sideLong, 0.04, 0.03, 0.45);
    }
  } else if (style === "twin") {
    for (const s of [-1, 1]) {
      const pig = new THREE.Group();
      pig.position.set(s * 0.31, 0.045, -0.075);
      pig.rotation.z = s * 0.3;
      hair.add(pig);
      pig.add(at(sph(0.062, "#F4A6C0", { rough: 0.5 }), 0, 0, 0));
      for (const l of [-1, 1]) {
        const bow = at(sph(0.052, "#F4A6C0", { rough: 0.5 }), l * 0.06, 0.04, 0);
        bow.scale.set(1.15, 0.62, 0.55);
        pig.add(bow);
      }
      for (const [px, py, pz, pr] of [[s * 0.075, -0.09, -0.02, 0.135], [s * 0.12, -0.24, -0.03, 0.12], [s * 0.15, -0.38, -0.035, 0.1], [s * 0.17, -0.5, -0.03, 0.08]] as [number, number, number, number][]) {
        pig.add(at(sph(pr, hairColor, { rough: HAIR_ROUGH, ws: 14, hs: 10 }), px, py, pz));
      }
      lock(pig, s * 0.18, -0.47, -0.025, 0.13, 0.068, 0.05, s * 0.12, hairColor, { rough: HAIR_ROUGH });
      addSway(pig, 0.06, 0.085, 0.6);
    }
  } else if (style === "bun") {
    const bunG = new THREE.Group();
    bunG.position.set(0, 0.345, -0.085);
    hair.add(bunG);
    bunG.add(at(sph(0.172, hairColor, { rough: HAIR_ROUGH, ws: 18, hs: 14 }), 0, 0.015, 0));
    bunG.add(at(sph(0.125, hairColor, { rough: HAIR_ROUGH }), 0, 0.095, -0.05));
    bunG.add(at(torus(0.115, 0.032, "#F4A6C0", { ts: 18 }), 0, -0.075, -0.005, 0.5));
    bunG.add(at(heartMesh(0.075, "#FFE6A8", 0.025, { metal: 0.3, rough: 0.4 }), 0.13, 0.045, 0.085));
    for (const s of [-1, 1]) lock(hair, s * 0.255, 0.02, 0.045, 0.15, 0.06, 0.03, -s * 0.08, hairColor);
  } else if (style === "wavy") {
    const shell = at(sph(0.25, hairColor, { rough: HAIR_ROUGH }), 0, -0.1, -0.17);
    shell.scale.set(1.22, 1.12, 0.68);
    hair.add(shell);
    for (const s of [-1, 1]) {
      const topWave = at(sph(0.15, hairColor, { rough: HAIR_ROUGH }), s * 0.3, 0.03, -0.02);
      topWave.scale.set(0.9, 1.02, 0.95);
      hair.add(topWave);
      const curl = new THREE.Group();
      curl.position.set(s * 0.31, 0.02, -0.03);
      hair.add(curl);
      const chain: [number, number, number, number][] = [
        [s * -0.035, -0.14, 0, 0.145],
        [s * 0.03, -0.28, 0.01, 0.14],
        [s * -0.035, -0.41, 0.02, 0.125],
        [s * 0.02, -0.53, 0.025, 0.105],
        [s * -0.01, -0.63, 0.035, 0.08],
      ];
      for (const [cx, cy, cz, cr] of chain) curl.add(at(sph(cr, hairColor, { rough: HAIR_ROUGH, ws: 14, hs: 10 }), cx, cy, cz));
      addSway(curl, 0.04, 0.035, 0.45);
    }
    const backCurl = new THREE.Group();
    backCurl.position.set(0, -0.1, -0.22);
    hair.add(backCurl);
    backCurl.add(at(sph(0.22, hairColor, { rough: HAIR_ROUGH }), 0, -0.18, -0.02));
    backCurl.add(at(sph(0.17, hairLight, { rough: 0.55 }), 0, -0.36, -0.03));
    backCurl.add(at(sph(0.11, hairColor, { rough: HAIR_ROUGH }), 0, -0.48, -0.02));
    addSway(backCurl, 0.045, 0.03, 0.45);
  } else if (style === "ponytail") {
    const tail = new THREE.Group();
    tail.position.set(0, 0.215, -0.21);
    tail.rotation.x = -0.3;
    hair.add(tail);
    tail.add(at(sph(0.07, "#F4A6C0", { rough: 0.5 }), 0, 0, -0.02));
    for (const [px, py, pz, pr] of [[0, -0.03, -0.15, 0.145], [0, -0.18, -0.235, 0.14], [0, -0.35, -0.26, 0.12], [0, -0.5, -0.245, 0.098], [0, -0.61, -0.22, 0.08]] as [number, number, number, number][]) {
      tail.add(at(sph(pr, hairColor, { rough: HAIR_ROUGH, ws: 16, hs: 12 }), px, py, pz));
    }
    lock(tail, 0, -0.6, -0.2, 0.15, 0.07, 0.32, 0, hairColor);
    addSway(tail, 0.09, 0.035, 0.6);
    for (const s of [-1, 1]) lock(hair, s * 0.26, 0.12, 0.13, 0.18, 0.06, 0.04, -s * 0.08, hairColor);
    const crown = at(sph(0.16, hairColor, { rough: HAIR_ROUGH }), 0, 0.28, -0.05);
    crown.scale.set(1.25, 0.75, 0.9);
    hair.add(crown);
  }

  // ── Head accessories ───────────────────────────────────────────────────────
  const acc = look.accessory || "none";
  if (acc === "glasses") {
    const frame = "#5C4A58";
    for (const s of [-1, 1]) {
      hair.add(at(torus(0.09, 0.015, frame, { ts: 22, rough: 0.4 }), s * 0.125, 0.012, 0.33, 0, s * 0.21, 0));
      const lens = at(sph(0.083, "#CFE8F5", { transparent: true, opacity: 0.26, basic: true }), s * 0.125, 0.012, 0.322, 0, s * 0.21, 0);
      lens.scale.set(1, 1, 0.08);
      hair.add(lens);
      hair.add(at(box(0.02, 0.024, 0.32, frame), s * 0.3, 0.03, 0.165));
    }
    hair.add(at(box(0.075, 0.022, 0.022, frame), 0, 0.038, 0.342));
  } else if (acc === "ribbon") {
    const bow = new THREE.Group();
    bow.position.set(0.15, 0.315, 0.1);
    bow.rotation.set(-0.2, 0.4, -0.4);
    for (const s of [-1, 1]) {
      const loop = at(sph(0.1, "#F4A6C0", { rough: 0.5 }), s * 0.095, 0, 0);
      loop.scale.set(1.1, 0.74, 0.42);
      bow.add(loop);
      const tail = at(rbox(0.05, 0.15, 0.025, 0.012, "#F4A6C0", { rough: 0.5 }), s * 0.045, -0.085, -0.01, 0, 0, s * 0.28);
      bow.add(tail);
    }
    bow.add(at(sph(0.048, "#E98FAE", { rough: 0.5 }), 0, 0, 0.025));
    hair.add(bow);
  } else if (acc === "headphones") {
    const band = "#9B86D9";
    hair.add(at(torus(0.385, 0.036, band, { arc: Math.PI, ts: 26, rough: 0.45 }), 0, 0.04, 0));
    for (const s of [-1, 1]) {
      hair.add(at(cyl(0.106, 0.106, 0.085, band, { seg: 20, rough: 0.45 }), s * 0.378, 0, 0, 0, 0, Math.PI / 2));
      hair.add(at(cyl(0.076, 0.076, 0.03, "#F8DCE8", { seg: 20, rough: 0.6 }), s * 0.42, 0, 0, 0, 0, Math.PI / 2));
      hair.add(at(torus(0.085, 0.02, "#FFE6A8", { ts: 18 }), s * 0.355, 0, 0, 0, Math.PI / 2, 0));
    }
  } else if (acc === "flower") {
    const fl = new THREE.Group();
    fl.position.set(-0.245, 0.215, 0.15);
    fl.rotation.set(0, -0.48, 0.2);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const petal = at(sph(0.056, i % 2 ? "#FFFFFF" : "#FFE6EF", { ws: 10, hs: 8, rough: 0.5 }), Math.cos(a) * 0.072, Math.sin(a) * 0.072, 0);
      petal.scale.set(1, 0.8, 0.4);
      fl.add(petal);
    }
    fl.add(at(sph(0.048, "#FFD36E", { rough: 0.45 }), 0, 0, 0.028));
    fl.add(at(sph(0.05, "#A8D8B9", { rough: 0.6 }), 0.09, -0.075, -0.02));
    hair.add(fl);
  } else if (acc === "cap") {
    const capColor = "#F4B6C8";
    const capTop = new THREE.Mesh(new THREE.SphereGeometry(0.372, 24, 12, 0, Math.PI * 2, 0, Math.PI * 0.5), mat(capColor, { rough: 0.7 }));
    capTop.position.set(0, 0.055, 0);
    hair.add(capTop);
    const brim = at(cyl(0.19, 0.26, 0.045, capColor, { seg: 22, rough: 0.7 }), 0, 0.068, 0.315, 0.12, 0, 0);
    brim.scale.set(1.16, 1, 0.86);
    hair.add(brim);
    hair.add(at(sph(0.05, "#FFE6A8", { rough: 0.5 }), 0, 0.428, 0));
    hair.add(at(heartMesh(0.1, "#FFFFFF", 0.03, { rough: 0.5 }), 0, 0.16, 0.372));
  }
  // ── Wearable gifts ─────────────────────────────────────────────────────────
  for (const item of equipped || []) {
    const c = item.color || "#F4CE7A";
    const slot = item.slot;
    if (slot === "neck") {
      const g = new THREE.Group();
      const chain = at(torus(0.13, 0.013, "#EBCB7B", { metal: 0.72, rough: 0.3, ts: 26 }), 0, 0.405, 0, Math.PI / 2);
      chain.scale.z = 0.86;
      g.add(chain);
      g.add(at(heartMesh(0.12, c, 0.05, { metal: 0.35, rough: 0.32 }), 0, 0.31, zFront + 0.03));
      g.add(at(sph(0.018, "#FFFFFF", { basic: true }), -0.03, 0.338, zFront + 0.058));
      torso.add(g);
    } else if (slot === "wrist") {
      armL.elbow.add(at(torus(0.074, 0.022, c, { metal: 0.4, rough: 0.38, ts: 18 }), 0, -LOWER_ARM + 0.052, 0, Math.PI / 2));
      armL.elbow.add(at(heartMesh(0.065, gold, 0.03, { metal: 0.5, rough: 0.3 }), -0.076, -LOWER_ARM + 0.02, 0.02, 0, -0.5, 0.2));
    } else if (slot === "finger") {
      const ring = at(torus(0.03, 0.0115, c, { metal: 0.65, rough: 0.28, ts: 16 }), 0.014, -0.068, 0.004, Math.PI / 2);
      armR.hand.add(ring);
      armR.hand.add(at(sph(0.016, "#FFFFFF", { basic: true, ws: 8, hs: 6 }), 0.014, -0.068, 0.036));
    } else if (slot === "hair") {
      const clip = new THREE.Group();
      clip.position.set(-0.27, 0.175, 0.165);
      clip.rotation.set(0, -0.5, 0.45);
      for (const side of [-1, 1]) {
        const loop = at(sph(0.085, c, { ws: 12, hs: 8, rough: 0.45 }), side * 0.075, 0, 0);
        loop.scale.set(1.05, 0.72, 0.42);
        clip.add(loop);
      }
      clip.add(at(sph(0.04, "#FFFFFF", { rough: 0.4 }), 0, 0, 0.03));
      hair.add(clip);
    } else if (slot === "charm") {
      torso.add(at(cyl(0.012, 0.012, 0.12, "#EBCB7B", { metal: 0.6, seg: 8 }), 0.2, -0.06, 0.13, 0.2, 0, -0.25));
      torso.add(at(heartMesh(0.1, c, 0.04, { rough: 0.4 }), 0.235, -0.15, 0.15));
    }
  }

  // ── Procedural animation ───────────────────────────────────────────────────
  const neutral = () => ({
    armLx: 0, armRx: 0, armLz: -REST_ARM_Z, armRz: REST_ARM_Z, armLy: 0, armRy: 0,
    elbowLx: -0.13, elbowRx: -0.13, elbowLz: 0, elbowRz: 0,
    legLx: 0, legRx: 0, legLz: 0, legRz: 0, kneeL: 0.04, kneeR: 0.04, footL: 0, footR: 0,
    bodyY: 0, jumpY: 0, bodyRZ: 0,
    torsoRX: 0, torsoRY: 0, torsoRZ: 0,
    headRX: 0, headRY: 0, headRZ: 0,
  });
  const pose = neutral();
  const target = neutral();
  const seed = hashStr(`${look.name}|${look.hairStyle}|${look.eyeColor}`);
  let phase = 0;
  let animTime = 0;
  let lastAnim: CharacterAnimation | null = null;

  const setFacial = (t: number, anim: CharacterAnimation, speedIn: number, dt: number) => {
    const eyeShapeBase = eyeShape === "happy" || expr === "joy" ? "happy" : expr === "wink" ? "wink" : "open";
    let eyeMode: "open" | "happy" | "blink" | "wink" | "closed" = eyeShapeBase;
    if (anim === "happy" || anim === "kiss") eyeMode = "happy";
    else if (anim === "sleep") eyeMode = "closed";
    else if (anim === "sad") eyeMode = eyeShapeBase === "open" ? "open" : "closed";
    const cyc = (t + seed * 1.7) % 4.3;
    const blinking = cyc > 4.15 || (seed > 45 && cyc > 0.2 && cyc < 0.29);
    if (eyeMode === "open" && blinking) eyeMode = "blink";
    for (const e of eyeRoots) {
      const open = eyeMode === "open" || (eyeMode === "wink" && e.side === 1);
      const happy = eyeMode === "happy" || (eyeMode === "wink" && e.side === -1);
      const line = eyeMode === "blink" || eyeMode === "closed";
      e.open.visible = open;
      e.happy.visible = !open && happy;
      e.line.visible = !open && !happy && line;
    }
    const baseMouth: MouthKind = expr === "joy" ? "joy" : expr === "pout" ? "pout" : expr === "sleepy" ? "sleepy" : expr === "blush" ? "blush" : expr === "wink" ? "wink" : "smile";
    let m: MouthKind = baseMouth;
    if (anim === "happy") m = "joy";
    else if (anim === "sleep") m = "sleepy";
    else if (anim === "sad") m = "pout";
    else if (anim === "kiss") m = "blush";
    else if (anim === "interact" || anim === "jump" || anim === "dance") m = baseMouth === "pout" || baseMouth === "sleepy" ? "smile" : baseMouth;
    for (const k of Object.keys(mouths) as MouthKind[]) mouths[k].visible = k === m;

    let lift = 0.008;
    let tilt = 0.06;
    if (anim === "sad" || m === "pout") {
      lift = -0.006;
      tilt = anim === "sad" || baseMouth === "pout" ? -0.22 : 0.16;
    } else if (anim === "happy" || m === "joy") {
      lift = 0.022;
      tilt = 0.1;
    } else if (anim === "sleep" || eyeShape === "sleepy" || expr === "sleepy") {
      lift = -0.012;
      tilt = 0.0;
    } else if (anim === "wave" || anim === "dance") {
      lift = 0.014;
      tilt = 0.08;
    }
    for (const b of brows) {
      b.mesh.position.y = 0.132 + lift + Math.sin(t * 2.1) * 0.002;
      b.mesh.rotation.z = b.side * tilt;
    }
    const pulse = 1 + Math.sin(t * 2.1) * 0.025 + (anim === "hug" || anim === "kiss" ? 0.09 : 0);
    for (const bl of blushList) {
      const base = (expr === "blush" ? 1.22 : expr === "pout" ? 1.08 : 0.9) * pulse;
      bl.scale.set(1.28 * base, 0.62 * base, 0.22);
    }
    // hair / tails secondary motion
    const spd = clampNum((speedIn > 0.05 ? speedIn : anim === "run" ? 5.4 : anim === "walk" ? 2.9 : 0) / 5.4, 0, 1.25);
    for (const s of swayRefs) {
      s.group.rotation.x = s.baseX + Math.sin(t * 1.7 + s.phase) * s.ampX + spd * s.speedFactor * 0.26;
      s.group.rotation.z = s.baseZ + Math.sin(t * 1.3 + s.phase * 1.3) * s.ampZ - spd * s.speedFactor * 0.04;
    }
    // small head bob while walking is already in pose; dt kept for signature symmetry
    void dt;
  };

  const update = (anim: CharacterAnimation, time: number, dt: number, speed?: number, turn?: number): void => {
    const d = clampNum(Number.isFinite(dt) ? dt : 0.016, 0.001, 0.05);
    if (anim !== lastAnim) {
      lastAnim = anim;
      animTime = 0;
    }
    animTime += d;
    Object.assign(target, neutral());
    const nominal = anim === "run" ? 5.4 : 2.9;
    const effSpeed = speed && speed > 0.05 ? speed : nominal;
    let speedFactor = 0;

    switch (anim) {
      case "walk":
      case "run": {
        const run = anim === "run";
        const stride = run ? RUN_STRIDE : WALK_STRIDE;
        speedFactor = clampNum(effSpeed / nominal, 0.45, 1.25);
        phase += (effSpeed / stride) * Math.PI * 2 * d;
        const s = Math.sin(phase);
        const c = Math.cos(phase);
        const legAmp = (run ? 0.84 : 0.5) * clampNum(speedFactor, 0.72, 1.08);
        target.legLx = -s * legAmp;
        target.legRx = s * legAmp;
        const kneeAmp = (run ? 1.34 : 0.84) * speedFactor;
        const kneeBase = run ? 0.22 : 0.07;
        target.kneeL = kneeBase + Math.max(0, c) * kneeAmp;
        target.kneeR = kneeBase + Math.max(0, -c) * kneeAmp;
        const armAmp = (run ? 0.82 : 0.48) * clampNum(speedFactor, 0.75, 1.08);
        target.armLx = s * armAmp;
        target.armRx = -s * armAmp;
        target.armLz = -REST_ARM_Z - (run ? 0.06 : 0.005);
        target.armRz = REST_ARM_Z + (run ? 0.06 : 0.005);
        target.elbowLx = -(run ? 1.18 : 0.22) - Math.max(0, s) * 0.14;
        target.elbowRx = -(run ? 1.18 : 0.22) - Math.max(0, -s) * 0.14;
        target.torsoRX = run ? 0.2 : 0.055;
        target.torsoRY = s * (run ? 0.1 : 0.06);
        target.torsoRZ = -s * (run ? 0.03 : 0.015);
        target.bodyRZ = -s * 0.024;
        target.headRX = run ? -0.1 : -0.02;
        target.headRY = -s * 0.04;
        target.headRZ = s * 0.02;
        const drop = (THIGH_LEN + SHIN_LEN) * (1 - Math.cos(legAmp * s));
        target.bodyY = run ? -drop * 0.55 + 0.03 : -drop + 0.006;
        target.jumpY = run ? Math.max(0, -Math.cos(phase * 2)) * 0.035 : 0;
        target.footL = -(target.legLx + target.kneeL) * 0.48;
        target.footR = -(target.legRx + target.kneeR) * 0.48;
        break;
      }
      case "sit": {
        target.bodyY = -0.275 + Math.sin(time * 2.0) * 0.006;
        target.legLx = -1.45;
        target.legRx = -1.45;
        target.legLz = -0.06;
        target.legRz = 0.06;
        target.kneeL = 1.36;
        target.kneeR = 1.36;
        target.footL = 0.05;
        target.footR = 0.05;
        target.torsoRX = 0.05 + Math.sin(time * 2.0) * 0.01;
        target.torsoRY = Math.sin(time * 0.5) * 0.04;
        target.armLx = -0.42 + Math.sin(time * 2.0) * 0.015;
        target.armRx = -0.42 - Math.sin(time * 2.0) * 0.015;
        target.armLz = -0.03;
        target.armRz = 0.03;
        target.elbowLx = -0.95;
        target.elbowRx = -0.95;
        target.headRX = 0.02 + Math.sin(time * 1.0) * 0.015;
        target.headRY = Math.sin(time * 0.6) * 0.1;
        target.headRZ = Math.sin(time * 0.5) * 0.025;
        break;
      }
      case "wave": {
        const w = Math.sin(time * 9.5);
        target.armRx = -0.2;
        target.armRz = 2.35 + w * 0.16;
        target.elbowRx = -0.3;
        target.elbowRz = 0.35 + Math.sin(time * 9.5 + 0.6) * 0.38;
        target.armLx = 0.1;
        target.armLz = -0.28;
        target.elbowLx = -0.55;
        target.bodyRZ = Math.sin(time * 4.75) * 0.025;
        target.bodyY = Math.abs(Math.sin(time * 4.75)) * 0.018;
        target.torsoRZ = Math.sin(time * 4.75) * 0.04;
        target.torsoRY = Math.sin(time * 2.6) * 0.04;
        target.headRZ = 0.06 + Math.sin(time * 4.75) * 0.03;
        target.headRY = Math.sin(time * 2.6) * 0.06;
        target.headRX = -0.03 + Math.sin(time * 2.4) * 0.02;
        break;
      }
      case "dance": {
        const s = Math.sin(time * 6.4);
        const b = Math.abs(Math.sin(time * 6.4));
        target.bodyY = b * 0.065;
        target.bodyRZ = s * 0.09;
        target.torsoRZ = s * 0.06;
        target.torsoRY = Math.sin(time * 3.2) * 0.14;
        target.armLz = -2.05 + s * 0.42;
        target.armRz = 2.05 + s * 0.42;
        target.armLx = -0.25;
        target.armRx = -0.25;
        target.elbowLx = -0.55 + s * 0.22;
        target.elbowRx = -0.55 + s * 0.22;
        target.elbowLz = 0.25;
        target.elbowRz = -0.25;
        target.legLx = -0.12 - Math.max(0, s) * 0.22;
        target.legRx = -0.12 - Math.max(0, -s) * 0.22;
        target.kneeL = 0.12 + Math.max(0, s) * 0.38;
        target.kneeR = 0.12 + Math.max(0, -s) * 0.38;
        target.footL = -0.08;
        target.footR = -0.08;
        target.headRZ = -s * 0.08;
        target.headRY = s * 0.15;
        target.headRX = -0.03 + b * 0.03;
        break;
      }
      case "hug": {
        target.armLx = -1.25;
        target.armRx = -1.25;
        target.armLz = 0.3;
        target.armRz = -0.3;
        target.elbowLx = -0.35;
        target.elbowRx = -0.35;
        target.elbowLz = 0.35;
        target.elbowRz = -0.35;
        target.torsoRX = 0.1;
        target.bodyY = Math.sin(time * 2.2) * 0.011 - 0.01;
        target.headRX = 0.08;
        target.headRZ = Math.sin(time * 1.5) * 0.07;
        target.headRY = Math.sin(time * 1.1) * 0.04;
        target.kneeL = 0.08;
        target.kneeR = 0.08;
        break;
      }
      case "hold_hands": {
        const s = Math.sin(time * 4.5);
        target.armLx = -1.08 + s * 0.06;
        target.armRx = -1.08 - s * 0.06;
        target.armLz = 0.26;
        target.armRz = -0.26;
        target.elbowLx = -0.24;
        target.elbowRx = -0.24;
        target.bodyY = Math.abs(s) * 0.014;
        target.bodyRZ = s * 0.025;
        target.torsoRX = 0.02;
        target.headRY = Math.sin(time * 1.2) * 0.08;
        target.headRZ = -s * 0.03;
        target.kneeL = 0.08;
        target.kneeR = 0.08;
        break;
      }
      case "kiss": {
        target.armLx = 0.5;
        target.armRx = 0.5;
        target.armLz = 0.3;
        target.armRz = -0.3;
        target.elbowLx = -0.4;
        target.elbowRx = -0.4;
        target.torsoRX = 0.2;
        target.headRX = 0.15;
        target.headRZ = Math.sin(time * 2) * 0.03;
        target.bodyY = Math.sin(time * 2.4) * 0.008;
        target.kneeL = 0.12;
        target.kneeR = 0.12;
        break;
      }
      case "jump": {
        const u = (animTime % 0.95) / 0.95;
        const air = u > 0.18 && u < 0.82 ? Math.sin(((u - 0.18) / 0.64) * Math.PI) : 0;
        const crouch = u <= 0.18 ? Math.sin((u / 0.18) * Math.PI * 0.5) : u >= 0.82 ? Math.sin(((1 - u) / 0.18) * Math.PI * 0.5) : 0;
        target.jumpY = air * 0.44;
        target.bodyY = -crouch * 0.09 + air * 0.02;
        target.kneeL = 0.12 + crouch * 1.15 + air * 0.55;
        target.kneeR = target.kneeL;
        target.legLx = -crouch * 0.55 - air * 0.2;
        target.legRx = target.legLx;
        target.footL = -crouch * 0.35 + air * 0.25;
        target.footR = target.footL;
        target.armLx = air * -0.8 + crouch * 0.5;
        target.armRx = target.armLx;
        target.armLz = -REST_ARM_Z - air * 2.0;
        target.armRz = REST_ARM_Z + air * 2.0;
        target.elbowLx = -0.25 - crouch * 0.3;
        target.elbowRx = target.elbowLx;
        target.torsoRX = 0.18 * crouch + 0.05;
        target.headRX = -0.06 * air;
        break;
      }
      case "happy": {
        const w = animTime * 9.5;
        const s = Math.sin(w);
        const bounce = Math.abs(s);
        target.jumpY = Math.max(0, Math.sin(w)) * 0.085;
        target.bodyY = bounce * 0.045 - 0.02;
        target.armLz = -2.15 + s * 0.18;
        target.armRz = 2.15 + s * 0.18;
        target.armLx = -0.35;
        target.armRx = -0.35;
        target.elbowLx = -0.35 - bounce * 0.3;
        target.elbowRx = target.elbowLx;
        target.elbowLz = 0.35;
        target.elbowRz = -0.35;
        target.bodyRZ = s * 0.055;
        target.torsoRY = s * 0.08;
        target.torsoRZ = s * 0.035;
        target.headRZ = -s * 0.07;
        target.headRX = -0.06;
        target.kneeL = 0.1 + bounce * 0.3;
        target.kneeR = target.kneeL;
        target.legLx = -0.08;
        target.legRx = -0.08;
        target.footL = -bounce * 0.1;
        target.footR = target.footL;
        break;
      }
      case "sad": {
        const br = Math.sin(time * 1.4);
        target.bodyY = -0.055 + br * 0.008;
        target.torsoRX = 0.2 + br * 0.012;
        target.torsoRZ = Math.sin(time * 0.6) * 0.02;
        target.headRX = 0.22 + br * 0.02;
        target.headRY = Math.sin(time * 0.4) * 0.07;
        target.headRZ = Math.sin(time * 0.55) * 0.035;
        target.armLx = -0.1;
        target.armRx = -0.1;
        target.armLz = -0.08;
        target.armRz = 0.08;
        target.elbowLx = -0.28;
        target.elbowRx = -0.28;
        target.kneeL = 0.16;
        target.kneeR = 0.16;
        target.legLx = -0.05;
        target.legRx = -0.05;
        target.footL = -0.03;
        target.footR = -0.03;
        break;
      }
      case "sleep": {
        const br = Math.sin(time * 1.15);
        target.bodyY = -0.09 + br * 0.012;
        target.torsoRX = 0.12 + br * 0.015;
        target.torsoRZ = Math.sin(time * 0.45) * 0.03;
        target.headRX = 0.2 + br * 0.02;
        target.headRY = 0.06;
        target.headRZ = 0.2 + Math.sin(time * 0.7) * 0.03;
        target.armLz = -REST_ARM_Z + 0.05;
        target.armRz = REST_ARM_Z - 0.05;
        target.elbowLx = -0.2;
        target.elbowRx = -0.2;
        target.kneeL = 0.18;
        target.kneeR = 0.18;
        target.legLx = 0.02;
        target.legRx = 0.02;
        break;
      }
      case "interact":
      default: {
        if (anim === "interact") {
          const cyc = Math.sin((animTime * Math.PI * 2) / 1.1);
          target.bodyY = -0.035 + Math.sin(animTime * 8) * 0.008;
          target.torsoRX = 0.22 + cyc * 0.04;
          target.torsoRY = cyc * 0.04;
          target.headRX = 0.16 + cyc * 0.03;
          target.headRY = 0.06 * Math.sin(animTime * 3);
          target.armRx = -1.15 + cyc * 0.14;
          target.armRz = 0.05;
          target.elbowRx = -0.25 - cyc * 0.18;
          target.armLx = -0.35 + cyc * 0.05;
          target.armLz = -0.28;
          target.elbowLx = -0.65;
          target.kneeL = 0.16;
          target.kneeR = 0.16;
          target.legLx = -0.08;
          target.legRx = -0.08;
          target.footL = -0.02;
          target.footR = -0.02;
        } else {
          target.bodyY = Math.sin(time * 2.1) * 0.011;
          target.torsoRX = Math.sin(time * 1.05) * 0.012;
          target.torsoRZ = Math.sin(time * 0.9) * 0.018;
          target.torsoRY = Math.sin(time * 0.5) * 0.035;
          target.armLx = Math.sin(time * 1.05) * 0.03;
          target.armRx = -Math.sin(time * 1.05) * 0.03;
          target.armLz = -REST_ARM_Z - Math.sin(time * 2.1 + 0.4) * 0.03;
          target.armRz = REST_ARM_Z + Math.sin(time * 2.1 + 0.4) * 0.03;
          target.elbowLx = -0.14 - Math.sin(time * 2.1) * 0.03;
          target.elbowRx = -0.14 - Math.sin(time * 2.1) * 0.03;
          target.headRY = Math.sin(time * 0.52) * 0.12 + Math.sin(time * 0.21 + 1) * 0.06;
          target.headRZ = Math.sin(time * 0.7) * 0.03;
          target.headRX = Math.sin(time * 0.45) * 0.025;
        }
        break;
      }
    }

    const moving = anim === "walk" || anim === "run";
    const kLimb = 1 - Math.exp(-(moving ? 20 : 15) * d);
    const kSlow = 1 - Math.exp(-11 * d);
    const kJump = 1 - Math.exp(-24 * d);
    pose.armLx += (target.armLx - pose.armLx) * kLimb;
    pose.armRx += (target.armRx - pose.armRx) * kLimb;
    pose.armLz += (target.armLz - pose.armLz) * kLimb;
    pose.armRz += (target.armRz - pose.armRz) * kLimb;
    pose.elbowLx += (target.elbowLx - pose.elbowLx) * kLimb;
    pose.elbowRx += (target.elbowRx - pose.elbowRx) * kLimb;
    pose.elbowLz += (target.elbowLz - pose.elbowLz) * kLimb;
    pose.elbowRz += (target.elbowRz - pose.elbowRz) * kLimb;
    pose.legLx += (target.legLx - pose.legLx) * kLimb;
    pose.legRx += (target.legRx - pose.legRx) * kLimb;
    pose.legLz += (target.legLz - pose.legLz) * kLimb;
    pose.legRz += (target.legRz - pose.legRz) * kLimb;
    pose.kneeL += (target.kneeL - pose.kneeL) * kLimb;
    pose.kneeR += (target.kneeR - pose.kneeR) * kLimb;
    pose.footL += (target.footL - pose.footL) * kLimb;
    pose.footR += (target.footR - pose.footR) * kLimb;
    const kBody = moving ? kLimb : kSlow;
    pose.bodyY += (target.bodyY - pose.bodyY) * kBody;
    pose.jumpY += (target.jumpY - pose.jumpY) * kJump;
    pose.bodyRZ += (target.bodyRZ - pose.bodyRZ) * (moving ? kLimb : kSlow);
    pose.torsoRX += (target.torsoRX - pose.torsoRX) * kSlow;
    pose.torsoRY += (target.torsoRY - pose.torsoRY) * (moving ? kLimb : kSlow);
    pose.torsoRZ += (target.torsoRZ - pose.torsoRZ) * kSlow;
    pose.headRX += (target.headRX - pose.headRX) * kSlow;
    pose.headRY += (target.headRY - pose.headRY) * kSlow;
    pose.headRZ += (target.headRZ - pose.headRZ) * kSlow;

    body.position.y = pose.bodyY + pose.jumpY;
    body.rotation.z = pose.bodyRZ;
    torso.rotation.set(pose.torsoRX, pose.torsoRY, pose.torsoRZ);
    head.rotation.set(pose.headRX, pose.headRY, pose.headRZ);
    armL.arm.rotation.set(pose.armLx, pose.armLy, pose.armLz);
    armR.arm.rotation.set(pose.armRx, pose.armRy, pose.armRz);
    armL.elbow.rotation.set(pose.elbowLx, 0, pose.elbowLz);
    armR.elbow.rotation.set(pose.elbowRx, 0, pose.elbowRz);
    legL.leg.rotation.set(pose.legLx, 0, pose.legLz);
    legR.leg.rotation.set(pose.legRx, 0, pose.legRz);
    legL.knee.rotation.x = pose.kneeL;
    legR.knee.rotation.x = pose.kneeR;
    legL.foot.rotation.x = pose.footL;
    legR.foot.rotation.x = pose.footR;

    setFacial(time, anim, speed ?? 0, d);
    void speedFactor;
    void turn;
    void cone;
  };

  update("idle", 0, 0.016);

  return {
    root,
    height: 1.86 * scale,
    update,
    dispose: () => disposeTree(root),
  };
}

/** Heuristic: parse the look JSON stored in room state; falls back to default look. */
export function lookFromJson(json: string | null | undefined): Partial<CharacterLook> {
  if (!json) return {};
  try {
    const parsed = JSON.parse(json);
    return parsed && typeof parsed === "object" ? (parsed as Partial<CharacterLook>) : {};
  } catch {
    return {};
  }
}

export function equippedFromJson(json: string | null | undefined): EquippedGift[] {
  if (!json) return [];
  try {
    const parsed = JSON.parse(json);
    return Array.isArray(parsed) ? (parsed as EquippedGift[]) : [];
  } catch {
    return [];
  }
}
