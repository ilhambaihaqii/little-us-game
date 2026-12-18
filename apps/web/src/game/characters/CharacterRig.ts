import * as THREE from "three";
import type { CharacterAnimation, CharacterLook, EquippedGift, ExpressionStyle, ShoesStyle } from "@little-us/types";
import { DEFAULT_LOOK } from "@little-us/shared";
import { at, box, capsule, cone, cyl, darken, disposeTree, heartMesh, lighten, mat, rbox, sph, torus } from "../utils";

export interface CharacterRig {
  root: THREE.Group;
  /** Applies procedural animations (idle, walk, run, sit, wave, dance, hug, hold_hands, kiss). */
  update: (anim: CharacterAnimation, time: number, dt: number) => void;
  dispose: () => void;
}

const REST_ARM_Z = 0.2;
const DARK = "#3B2C38";
const MOUTH = "#C4637A";
const BLUSH = "#FF8FAE";

export function createCharacterRig(lookInput: Partial<CharacterLook> | null | undefined, equipped: EquippedGift[] = []): CharacterRig {
  const look: CharacterLook = { ...DEFAULT_LOOK, ...(lookInput || {}) } as CharacterLook;
  const skin = look.skinColor || DEFAULT_LOOK.skinColor;
  const hairColor = look.hairColor || DEFAULT_LOOK.hairColor;
  const top = look.topColor || DEFAULT_LOOK.topColor;
  const bottom = look.bottomColor || DEFAULT_LOOK.bottomColor;
  const shoes = look.shoesColor || DEFAULT_LOOK.shoesColor;
  const scale = look.bodyType === "petite" ? 0.9 : look.bodyType === "tall" ? 1.1 : 1.0;
  const headScale = look.bodyType === "petite" ? 1.07 : look.bodyType === "tall" ? 0.95 : 1.0;

  const root = new THREE.Group();
  root.name = "character";
  root.scale.setScalar(scale);
  const body = new THREE.Group();
  root.add(body);

  // ── Legs & shoes ───────────────────────────────────────────────────────────
  const isSkirtish = look.bottomStyle === "skirt" || look.topStyle === "dress";
  const legColor = look.bottomStyle === "pants" ? bottom : skin;
  const makeShoe = (): THREE.Group => {
    const g = new THREE.Group();
    const style: ShoesStyle = look.shoesStyle || "sneakers";
    if (style === "boots") {
      g.add(at(rbox(0.155, 0.21, 0.25, 0.055, shoes), 0, 0.105, 0.03));
      g.add(at(rbox(0.165, 0.045, 0.26, 0.02, darken(shoes, 0.2)), 0, 0.02, 0.03));
      g.add(at(torus(0.078, 0.022, lighten(shoes, 0.3)), 0, 0.2, 0.0, Math.PI / 2));
    } else if (style === "maryjanes") {
      g.add(at(rbox(0.15, 0.095, 0.24, 0.045, shoes), 0, 0.05, 0.03));
      g.add(at(box(0.16, 0.03, 0.03, lighten(shoes, 0.35)), 0, 0.085, 0.075));
      g.add(at(sph(0.026, "#FFFFFF"), 0, 0.1, 0.09));
    } else if (style === "slippers") {
      g.add(at(rbox(0.155, 0.06, 0.26, 0.028, shoes), 0, 0.035, 0.035));
      g.add(at(sph(0.07, lighten(shoes, 0.45)), 0, 0.085, 0.11));
      (g.children[1] as THREE.Mesh).scale.set(1.15, 0.6, 0.8);
    } else {
      // sneakers
      g.add(at(rbox(0.15, 0.095, 0.25, 0.045, shoes), 0, 0.06, 0.03));
      g.add(at(box(0.16, 0.035, 0.265, "#FFFFFF"), 0, 0.018, 0.03));
      g.add(at(sph(0.055, "#FFFFFF"), 0, 0.05, 0.135));
      g.add(at(box(0.08, 0.012, 0.02, lighten(shoes, 0.5)), 0, 0.1, 0.07));
    }
    return g;
  };

  const legL = new THREE.Group();
  const legR = new THREE.Group();
  legL.position.set(-0.105, 0.46, 0);
  legR.position.set(0.105, 0.46, 0);
  for (const [leg, side] of [
    [legL, -1],
    [legR, 1],
  ] as [THREE.Group, number][]) {
    leg.add(at(cyl(0.075, 0.082, 0.4, legColor), 0, -0.21, 0));
    if (look.bottomStyle === "shorts" && look.topStyle !== "dress") leg.add(at(cyl(0.096, 0.1, 0.15, bottom), 0, -0.075, 0));
    if (look.bottomStyle !== "pants" && look.shoesStyle !== "boots") {
      leg.add(at(cyl(0.083, 0.086, 0.09, "#FFFFFF"), 0, -0.35, 0));
    }
    const shoe = makeShoe();
    shoe.position.set(0, -0.44, 0.02);
    leg.add(shoe);
    // tiny socks detail for boots-less styles
    leg.userData.side = side;
    body.add(leg);
  }

  // ── Hips & bottom garment ──────────────────────────────────────────────────
  const waist = new THREE.Group();
  body.add(waist);
  if (look.topStyle === "dress") {
    waist.add(at(sph(0.3, "#FFFFFF"), -0.075, 0.6, 0.205, 0, 0, 0.5));
    waist.add(at(sph(0.3, "#FFFFFF"), 0.075, 0.6, 0.205, 0, 0, -0.5));
  } else if (look.bottomStyle === "skirt") {
    waist.add(at(cyl(0.205, 0.345, 0.3, bottom, { seg: 22 }), 0, 0.55, 0));
    waist.add(at(torus(0.335, 0.022, lighten(bottom, 0.35), { ts: 26 }), 0, 0.405, 0, Math.PI / 2));
  } else if (look.bottomStyle === "shorts") {
    waist.add(at(cyl(0.235, 0.25, 0.16, bottom, { seg: 20 }), 0, 0.5, 0));
  } else {
    waist.add(at(cyl(0.23, 0.24, 0.16, bottom, { seg: 20 }), 0, 0.5, 0));
  }

  // ── Torso & top ────────────────────────────────────────────────────────────
  const torso = new THREE.Group();
  torso.position.set(0, 0.7, 0);
  body.add(torso);
  const topStyle = look.topStyle || "sweater";
  if (topStyle === "dress") {
    torso.add(at(cyl(0.2, 0.37, 0.42, top, { seg: 24 }), 0, -0.14, 0));
    torso.add(at(cyl(0.19, 0.205, 0.3, top, { seg: 22 }), 0, 0.12, 0));
    torso.add(at(sph(0.195, top), 0, 0.24, 0));
    torso.add(at(torus(0.205, 0.035, "#FFFFFF"), 0, -0.02, 0, Math.PI / 2));
    torso.add(at(heartMesh(0.11, "#FFFFFF", 0.04), 0.12, 0.06, 0.205));
    torso.add(at(sph(0.2, lighten(top, 0.2)), -0.12, 0.245, 0.1));
    torso.add(at(sph(0.2, lighten(top, 0.2)), 0.12, 0.245, 0.1));
  } else {
    torso.add(at(cyl(0.2, 0.235, 0.44, top, { seg: 24 }), 0, 0, 0));
    torso.add(at(sph(0.2, top), 0, 0.22, 0));
    // neck
    torso.add(at(cyl(0.085, 0.095, 0.12, darken(skin, 0.04)), 0, 0.34, 0));
    if (topStyle === "sweater") {
      torso.add(at(torus(0.118, 0.036, lighten(top, 0.35)), 0, 0.225, 0, Math.PI / 2));
      torso.add(at(box(0.02, 0.24, 0.02, lighten(top, 0.3)), 0, 0.02, 0.228));
      torso.add(at(torus(0.232, 0.03, lighten(top, 0.25), { ts: 26 }), 0, -0.2, 0, Math.PI / 2));
    } else if (topStyle === "hoodie") {
      torso.add(at(sph(0.17, top), 0, 0.22, -0.13));
      (torso.children[torso.children.length - 1] as THREE.Mesh).scale.set(1.3, 0.72, 0.85);
      torso.add(at(rbox(0.28, 0.13, 0.05, 0.03, lighten(top, 0.2)), 0, -0.05, 0.215));
      torso.add(at(box(0.016, 0.14, 0.02, "#FFFFFF"), -0.055, 0.15, 0.215, 0, 0, 0.08));
      torso.add(at(box(0.016, 0.14, 0.02, "#FFFFFF"), 0.055, 0.15, 0.215, 0, 0, -0.08));
      torso.add(at(sph(0.022, "#FFFFFF"), -0.06, 0.075, 0.22));
      torso.add(at(sph(0.022, "#FFFFFF"), 0.06, 0.075, 0.22));
    } else if (topStyle === "tee") {
      torso.add(at(torus(0.105, 0.03, lighten(top, 0.4)), 0, 0.225, 0, Math.PI / 2));
      torso.add(at(heartMesh(0.13, lighten(top, 0.55), 0.04), 0, 0.08, 0.22));
    } else if (topStyle === "cardigan") {
      torso.add(at(rbox(0.115, 0.4, 0.035, 0.02, "#FFF8F2"), 0, 0, 0.215));
      for (let i = 0; i < 3; i++) torso.add(at(sph(0.02, "#E7B7C8"), 0.045, 0.12 - i * 0.11, 0.24));
      torso.add(at(torus(0.2, 0.03, lighten(top, 0.3), { ts: 20, arc: Math.PI * 1.25 }), 0, 0.14, 0.02, Math.PI / 2, 0.9, 0));
    } else if (topStyle === "overalls") {
      torso.add(at(rbox(0.25, 0.22, 0.05, 0.025, bottom), 0, 0.06, 0.212));
      torso.add(at(box(0.04, 0.2, 0.03, bottom), -0.115, 0.2, 0.2, 0.25, 0, 0));
      torso.add(at(box(0.04, 0.2, 0.03, bottom), 0.115, 0.2, 0.2, 0.25, 0, 0));
      torso.add(at(sph(0.022, "#F4CE7A"), -0.1, 0.15, 0.245));
      torso.add(at(sph(0.022, "#F4CE7A"), 0.1, 0.15, 0.245));
      torso.add(at(heartMesh(0.1, lighten(bottom, 0.45), 0.035), 0, 0.03, 0.245));
    }
  }
  if (topStyle === "dress") torso.add(at(cyl(0.085, 0.095, 0.12, darken(skin, 0.04)), 0, 0.34, 0));
  // waist bow for dress / skirt accent
  if (topStyle === "dress") {
    torso.add(at(sph(0.075, "#F4A6C0"), -0.085, 0.02, 0.2, 0, 0, 0.5));
    torso.add(at(sph(0.075, "#F4A6C0"), 0.085, 0.02, 0.2, 0, 0, -0.5));
    torso.add(at(sph(0.04, "#E98FAE"), 0, 0.02, 0.225));
  }

  // ── Arms ───────────────────────────────────────────────────────────────────
  const armL = new THREE.Group();
  const armR = new THREE.Group();
  armL.position.set(-0.3, 0.16, 0);
  armR.position.set(0.3, 0.16, 0);
  torso.add(armL, armR);
  const shortSleeve = topStyle === "tee" || topStyle === "dress";
  const sleeveLen = shortSleeve ? 0.12 : 0.2;
  for (const [arm, side] of [
    [armL, -1],
    [armR, 1],
  ] as [THREE.Group, number][]) {
    if (topStyle === "dress") {
      arm.add(at(sph(0.108, top), 0, -0.025, 0));
      (arm.children[0] as THREE.Mesh).scale.set(1, 0.85, 0.95);
    } else if (topStyle === "cardigan") {
      arm.add(at(cyl(0.09, 0.098, sleeveLen + 0.06, top, { seg: 14 }), 0, -(sleeveLen + 0.06) / 2, 0));
    } else {
      arm.add(at(cyl(0.086, 0.082, sleeveLen + 0.04, top, { seg: 14 }), 0, -(sleeveLen + 0.04) / 2, 0));
      if (!shortSleeve) arm.add(at(torus(0.079, 0.026, lighten(top, 0.28)), 0, -(sleeveLen + 0.03), 0, Math.PI / 2));
    }
    arm.add(at(capsule(0.06, 0.19, skin), 0, -0.23, 0));
    arm.add(at(sph(0.072, skin), 0, -0.385, 0));
    arm.rotation.z = side * REST_ARM_Z;
  }

  // ── Head & face ────────────────────────────────────────────────────────────
  const head = new THREE.Group();
  head.position.set(0, 1.16, 0);
  head.scale.setScalar(headScale);
  body.add(head);
  const face = at(sph(0.32, skin, { ws: 24, hs: 18 }), 0, 0, 0);
  face.scale.set(1, 0.95, 0.94);
  head.add(face);
  head.add(at(sph(0.06, skin), -0.305, -0.02, 0));
  head.add(at(sph(0.06, skin), 0.305, -0.02, 0));

  // Eyes
  const expr: ExpressionStyle = look.expression || "smile";
  const eyeShape = look.eyeShape || "round";
  const eyeColor = look.eyeColor || DEFAULT_LOOK.eyeColor;
  const makeEye = (side: number, closed: boolean): THREE.Group => {
    const g = new THREE.Group();
    g.position.set(side * 0.118, 0.005, 0.283);
    g.rotation.y = side * 0.2;
    if (closed) {
      // happy closed eye "∩"
      g.add(at(torus(0.05, 0.014, DARK, { arc: Math.PI, ts: 12 }), 0, -0.012, 0.02));
      return g;
    }
    const sparkle = eyeShape === "sparkle";
    const open = new THREE.Group();
    const base = at(sph(0.064, DARK, { ws: 14, hs: 10 }), 0, 0, 0);
    base.scale.set(0.82, 1.14, 0.42);
    const iris = at(sph(0.049, eyeColor, { ws: 14, hs: 10 }), 0, -0.004, 0.022);
    iris.scale.set(sparkle ? 0.92 : 0.84, 1.06, 0.4);
    open.add(base, iris);
    const hl = at(sph(sparkle ? 0.026 : 0.02, "#FFFFFF", { basic: true }), 0.018, 0.03, 0.05);
    open.add(hl);
    if (sparkle) {
      open.add(at(sph(0.014, "#FFFFFF", { basic: true }), -0.018, -0.024, 0.048));
      open.add(at(sph(0.008, "#FFFFFF", { basic: true }), 0.03, -0.008, 0.05));
    }
    if (eyeShape === "sleepy" || expr === "sleepy") {
      const lid = at(rbox(0.15, 0.07, 0.07, 0.028, skin), 0, 0.048, 0.035);
      open.add(lid);
      open.scale.set(1, 0.85, 1);
    }
    g.add(open);
    return g;
  };
  const leftClosed = expr === "joy" || eyeShape === "happy" || expr === "wink";
  const rightClosed = expr === "joy" || eyeShape === "happy";
  head.add(makeEye(-1, leftClosed));
  head.add(makeEye(1, rightClosed));

  // Blush
  const blushScale = expr === "blush" ? 1.25 : expr === "pout" ? 1.1 : 0.9;
  for (const side of [-1, 1]) {
    const b = at(sph(0.062, BLUSH, { transparent: true, opacity: 0.55 }), side * 0.2, -0.075, 0.248, 0, side * 0.42, 0);
    b.scale.set(1.25 * blushScale, 0.62 * blushScale, 0.25);
    head.add(b);
  }
  // Mouth
  const mouth = new THREE.Group();
  mouth.position.set(0, 0, 0.3);
  head.add(mouth);
  if (expr === "joy") {
    const open = at(sph(0.05, "#D4637E"), 0, -0.108, -0.012);
    open.scale.set(1.15, 0.72, 0.35);
    mouth.add(open);
    mouth.add(at(sph(0.028, "#FF9DB3"), 0, -0.128, 0.0));
  } else if (expr === "sleepy") {
    mouth.add(at(torus(0.022, 0.011, MOUTH, { ts: 10, rs: 6 }), 0, -0.112, 0));
  } else if (expr === "pout") {
    mouth.add(at(torus(0.034, 0.012, MOUTH, { arc: Math.PI, ts: 12 }), 0, -0.128, 0));
  } else {
    const r = expr === "blush" ? 0.03 : 0.04;
    mouth.add(at(torus(r, 0.012, MOUTH, { arc: Math.PI, ts: 12 }), 0, -0.086 - (expr === "blush" ? 0 : 0.004), 0, 0, 0, Math.PI));
  }
  // Nose
  head.add(at(sph(0.018, darken(skin, 0.14)), 0, -0.048, 0.31));

  // ── Hair ───────────────────────────────────────────────────────────────────
  const hair = new THREE.Group();
  head.add(hair);
  const capGeo = new THREE.SphereGeometry(0.346, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.58);
  const cap = new THREE.Mesh(capGeo, mat(hairColor));
  cap.position.set(0, 0.035, -0.02);
  cap.rotation.x = -0.25;
  hair.add(cap);
  // bangs
  const bang1 = at(sph(0.14, hairColor, { ws: 14, hs: 10 }), 0, 0.17, 0.245);
  bang1.scale.set(1.25, 0.62, 0.62);
  hair.add(bang1);
  for (const side of [-1, 1]) {
    const b = at(sph(0.115, hairColor, { ws: 14, hs: 10 }), side * 0.17, 0.15, 0.225, 0, side * 0.5, side * 0.15);
    b.scale.set(0.95, 0.72, 0.62);
    hair.add(b);
    const sideburn = at(sph(0.075, hairColor), side * 0.295, 0.02, 0.07);
    sideburn.scale.set(0.7, 1.35, 0.9);
    hair.add(sideburn);
  }
  const style = look.hairStyle || "short";
  const hairTie = "#F4A6C0";
  if (style === "bob" || style === "long" || style === "ponytail") {
    for (const side of [-1, 1]) {
      const s = at(sph(0.17, hairColor), side * 0.265, -0.065, -0.02);
      s.scale.set(0.74, 1.06, 0.96);
      hair.add(s);
    }
    const back = at(sph(0.2, hairColor), 0, -0.06, -0.2);
    back.scale.set(1.36, 1.02, 0.72);
    hair.add(back);
  }
  if (style === "long") {
    hair.add(at(rbox(0.5, 0.9, 0.16, 0.08, hairColor), 0, -0.54, -0.21));
    for (const side of [-1, 1]) {
      hair.add(at(capsule(0.07, 0.42, hairColor), side * 0.285, -0.37, 0.03));
      hair.add(at(sph(0.082, hairColor), side * 0.285, -0.63, 0.03));
    }
  } else if (style === "twin") {
    for (const side of [-1, 1]) {
      hair.add(at(sph(0.06, hairTie), side * 0.33, 0.05, -0.08));
      hair.add(at(sph(0.15, hairColor), side * 0.4, -0.1, -0.1));
      hair.add(at(sph(0.125, hairColor), side * 0.45, -0.3, -0.11));
      hair.add(at(sph(0.095, hairColor), side * 0.47, -0.47, -0.12));
    }
  } else if (style === "bun") {
    hair.add(at(sph(0.17, hairColor, { ws: 18, hs: 14 }), 0, 0.34, -0.1));
    hair.add(at(torus(0.1, 0.03, hairTie), 0, 0.235, -0.08, 0.6));
  } else if (style === "wavy") {
    for (const side of [-1, 1]) {
      hair.add(at(sph(0.15, hairColor), side * 0.31, 0.02, -0.02));
      hair.add(at(sph(0.15, hairColor), side * 0.35, -0.18, -0.04));
      hair.add(at(sph(0.125, hairColor), side * 0.3, -0.38, -0.05));
      hair.add(at(sph(0.1, hairColor), side * 0.26, -0.52, -0.02));
    }
    const back = at(sph(0.2, hairColor), 0, -0.28, -0.19);
    back.scale.set(1.42, 1.2, 0.7);
    hair.add(back);
  } else if (style === "ponytail") {
    hair.add(at(sph(0.06, hairTie), 0, 0.2, -0.3));
    hair.add(at(sph(0.14, hairColor), 0, 0.1, -0.4));
    hair.add(at(sph(0.13, hairColor), 0, -0.12, -0.46));
    hair.add(at(sph(0.1, hairColor), 0, -0.33, -0.48));
    hair.add(at(sph(0.078, hairColor), 0, -0.5, -0.45));
  }

  // ── Head accessory ─────────────────────────────────────────────────────────
  const acc = look.accessory || "none";
  if (acc === "glasses") {
    const frame = "#5C4A58";
    for (const side of [-1, 1]) {
      hair.add(at(torus(0.086, 0.015, frame, { ts: 20 }), side * 0.118, 0.01, 0.325, 0, side * 0.2, 0));
      const lens = at(sph(0.08, "#CFE8F5", { transparent: true, opacity: 0.28, basic: true }), side * 0.118, 0.01, 0.318, 0, side * 0.2, 0);
      lens.scale.set(1, 1, 0.08);
      hair.add(lens);
      hair.add(at(box(0.02, 0.022, 0.3, frame), side * 0.29, 0.03, 0.17));
    }
    hair.add(at(box(0.075, 0.02, 0.02, frame), 0, 0.035, 0.335));
  } else if (acc === "ribbon") {
    const bow = new THREE.Group();
    bow.position.set(0.14, 0.3, 0.12);
    bow.rotation.set(-0.2, 0.35, -0.35);
    for (const side of [-1, 1]) {
      const loop = at(sph(0.1, "#F4A6C0"), side * 0.095, 0, 0);
      loop.scale.set(1.1, 0.72, 0.42);
      bow.add(loop);
    }
    bow.add(at(sph(0.047, "#E98FAE"), 0, 0, 0.02));
    hair.add(bow);
  } else if (acc === "headphones") {
    const band = "#9B86D9";
    hair.add(at(torus(0.375, 0.036, band, { arc: Math.PI, ts: 24 }), 0, 0.04, 0));
    for (const side of [-1, 1]) {
      hair.add(at(cyl(0.105, 0.105, 0.08, band, { seg: 18 }), side * 0.37, 0, 0, 0, 0, Math.PI / 2));
      hair.add(at(cyl(0.075, 0.075, 0.03, "#F8DCE8", { seg: 18 }), side * 0.41, 0, 0, 0, 0, Math.PI / 2));
    }
  } else if (acc === "flower") {
    const fl = new THREE.Group();
    fl.position.set(-0.24, 0.21, 0.15);
    fl.rotation.set(0, -0.45, 0.2);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      fl.add(at(sph(0.055, "#FFFFFF", { ws: 10, hs: 8 }), Math.cos(a) * 0.072, Math.sin(a) * 0.072, 0));
    }
    fl.add(at(sph(0.048, "#FFD36E"), 0, 0, 0.025));
    fl.add(at(sph(0.05, "#A8D8B9"), 0.09, -0.07, -0.02));
    hair.add(fl);
  } else if (acc === "cap") {
    const capColor = "#F4B6C8";
    const capTop = new THREE.Mesh(new THREE.SphereGeometry(0.365, 22, 10, 0, Math.PI * 2, 0, Math.PI * 0.5), mat(capColor));
    capTop.position.set(0, 0.055, 0);
    hair.add(capTop);
    const brim = at(cyl(0.19, 0.25, 0.045, capColor, { seg: 20 }), 0, 0.07, 0.31, 0.12, 0, 0);
    brim.scale.set(1.15, 1, 0.85);
    hair.add(brim);
    hair.add(at(sph(0.045, "#FFFFFF"), 0, 0.425, 0));
  }

  // ── Wearable gifts ─────────────────────────────────────────────────────────
  for (const item of equipped || []) {
    const c = item.color || "#F4CE7A";
    const slot = item.slot;
    if (slot === "neck") {
      const g = new THREE.Group();
      g.add(at(torus(0.15, 0.02, "#EBCB7B", { metal: 0.7, rough: 0.32, ts: 26 }), 0, 0.235, 0.01, Math.PI / 2));
      const pendant = at(heartMesh(0.125, c, 0.05, { metal: 0.35, rough: 0.32 }), 0, 0.135, 0.205);
      g.add(pendant);
      g.add(at(sph(0.022, "#FFFFFF", { basic: true }), -0.025, 0.85 - 0.69, 0.236));
      torso.add(g);
    } else if (slot === "wrist") {
      armL.add(at(torus(0.083, 0.026, c, { metal: 0.4, rough: 0.38, ts: 18 }), 0, -0.325, 0, Math.PI / 2));
      armL.add(at(heartMesh(0.065, "#FFD36E", 0.03, { metal: 0.5, rough: 0.3 }), 0.075, -0.36, 0.01));
    } else if (slot === "finger") {
      armR.add(at(torus(0.048, 0.016, c, { metal: 0.65, rough: 0.28, ts: 16 }), -0.012, -0.378, 0.02, Math.PI / 2, 0, 0.3));
      armR.add(at(sph(0.026, "#FFFFFF", { basic: true }), -0.03, -0.372, 0.07));
    } else if (slot === "hair") {
      const clip = new THREE.Group();
      clip.position.set(-0.27, 0.17, 0.17);
      clip.rotation.set(0, -0.5, 0.45);
      for (const side of [-1, 1]) {
        const loop = at(sph(0.085, c, { ws: 12, hs: 8 }), side * 0.075, 0, 0);
        loop.scale.set(1.05, 0.72, 0.42);
        clip.add(loop);
      }
      clip.add(at(sph(0.04, "#FFFFFF"), 0, 0, 0.03));
      hair.add(clip);
    } else if (slot === "charm") {
      torso.add(at(cyl(0.012, 0.012, 0.12, "#EBCB7B", { metal: 0.6 }), 0.2, -0.1, 0.14, 0.2, 0, -0.25));
      torso.add(at(heartMesh(0.1, c, 0.04, { rough: 0.4 }), 0.235, -0.19, 0.16));
    }
  }

  // ── Procedural animation ───────────────────────────────────────────────────
  const pose = {
    armLx: 0,
    armRx: 0,
    armLz: -REST_ARM_Z,
    armRz: REST_ARM_Z,
    legLx: 0,
    legRx: 0,
    bodyY: 0,
    bodyRX: 0,
    bodyRZ: 0,
    headRX: 0,
    headRY: 0,
    headRZ: 0,
  };

  const update = (anim: CharacterAnimation, time: number, dt: number): void => {
    const t = time;
    const target = { armLx: 0, armRx: 0, armLz: -REST_ARM_Z, armRz: REST_ARM_Z, legLx: 0, legRx: 0, bodyY: 0, bodyRX: 0, bodyRZ: 0, headRX: 0, headRY: Math.sin(t * 0.7) * 0.08, headRZ: 0 };
    switch (anim) {
      case "walk": {
        const s = Math.sin(t * 9);
        target.legLx = s * 0.55;
        target.legRx = -s * 0.55;
        target.armLx = -s * 0.5;
        target.armRx = s * 0.5;
        target.bodyY = Math.abs(Math.cos(t * 9)) * 0.035;
        target.bodyRZ = s * 0.03;
        target.headRY = 0;
        break;
      }
      case "run": {
        const s = Math.sin(t * 12);
        target.legLx = s * 0.85;
        target.legRx = -s * 0.85;
        target.armLx = -s * 0.85;
        target.armRx = s * 0.85;
        target.armLz = -0.28;
        target.armRz = 0.28;
        target.bodyY = Math.abs(Math.cos(t * 12)) * 0.06;
        target.bodyRX = 0.18;
        target.headRX = -0.1;
        target.headRY = 0;
        break;
      }
      case "sit": {
        target.legLx = -Math.PI / 2 - 0.06;
        target.legRx = -Math.PI / 2 - 0.06;
        target.armLx = -0.5;
        target.armRx = -0.5;
        target.bodyY = -0.23;
        target.bodyRX = -0.05;
        target.headRY = Math.sin(t * 0.8) * 0.1;
        break;
      }
      case "wave": {
        target.armRz = 2.4 + Math.sin(t * 11) * 0.3;
        target.armRx = -0.15;
        target.armLz = -REST_ARM_Z - 0.05;
        target.bodyRZ = Math.sin(t * 5.5) * 0.03;
        target.bodyY = Math.abs(Math.sin(t * 5.5)) * 0.02;
        target.headRZ = 0.06;
        break;
      }
      case "dance": {
        const s = Math.sin(t * 6.5);
        target.armRz = 2.25 + s * 0.45;
        target.armLz = -2.25 + s * 0.45;
        target.armRx = -0.3;
        target.armLx = -0.3;
        target.bodyY = Math.abs(Math.sin(t * 6.5)) * 0.07;
        target.bodyRZ = s * 0.09;
        target.headRZ = -s * 0.07;
        target.legLx = Math.sin(t * 6.5) * 0.12;
        target.legRx = -Math.sin(t * 6.5) * 0.12;
        break;
      }
      case "hug": {
        target.armLx = -1.3;
        target.armRx = -1.3;
        target.armLz = 0.32;
        target.armRz = -0.32;
        target.bodyRX = 0.14;
        target.bodyY = Math.sin(t * 2.2) * 0.012 - 0.01;
        target.headRX = 0.08;
        target.headRZ = Math.sin(t * 1.6) * 0.07;
        break;
      }
      case "hold_hands": {
        target.armLx = -1.1 + Math.sin(t * 9) * 0.12;
        target.armRx = -1.1 - Math.sin(t * 9) * 0.12;
        target.armLz = 0.3;
        target.armRz = -0.3;
        target.bodyY = Math.abs(Math.sin(t * 4.5)) * 0.015;
        break;
      }
      case "kiss": {
        target.bodyRX = 0.24;
        target.headRX = 0.16;
        target.armLx = 0.65;
        target.armRx = 0.65;
        target.armLz = 0.38;
        target.armRz = -0.38;
        target.headRZ = Math.sin(t * 2) * 0.03;
        break;
      }
      case "idle":
      default: {
        target.bodyY = Math.sin(t * 2.1) * 0.012;
        target.armLz = -REST_ARM_Z - Math.sin(t * 2.1) * 0.03;
        target.armRz = REST_ARM_Z + Math.sin(t * 2.1) * 0.03;
        target.headRZ = Math.sin(t * 0.9) * 0.03;
        break;
      }
    }
    const k = 1 - Math.exp(-12 * Math.min(0.05, Math.max(0.001, dt)));
    pose.armLx += (target.armLx - pose.armLx) * k;
    pose.armRx += (target.armRx - pose.armRx) * k;
    pose.armLz += (target.armLz - pose.armLz) * k;
    pose.armRz += (target.armRz - pose.armRz) * k;
    pose.legLx += (target.legLx - pose.legLx) * k;
    pose.legRx += (target.legRx - pose.legRx) * k;
    pose.bodyY += (target.bodyY - pose.bodyY) * k;
    pose.bodyRX += (target.bodyRX - pose.bodyRX) * k;
    pose.bodyRZ += (target.bodyRZ - pose.bodyRZ) * k;
    pose.headRX += (target.headRX - pose.headRX) * k;
    pose.headRY += (target.headRY - pose.headRY) * k;
    pose.headRZ += (target.headRZ - pose.headRZ) * k;

    armL.rotation.set(pose.armLx, 0, pose.armLz);
    armR.rotation.set(pose.armRx, 0, pose.armRz);
    legL.rotation.x = pose.legLx;
    legR.rotation.x = pose.legRx;
    body.position.y = pose.bodyY;
    body.rotation.x = pose.bodyRX;
    body.rotation.z = pose.bodyRZ;
    head.rotation.set(pose.headRX, pose.headRY, pose.headRZ);
  };

  update("idle", 0, 0.016);

  return {
    root,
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
