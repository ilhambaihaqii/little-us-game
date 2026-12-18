import * as THREE from "three";
import type { GiftCustomization, GiftModelType } from "@little-us/types";
import { at, box, capsule, cone, cyl, darken, heartMesh, lighten, makePlaceholderPhoto, rbox, sph, starMesh, torus } from "../utils";

export interface GiftModelOpts {
  photoTexture?: THREE.Texture | null;
  /** Emoji shown on the placeholder photo when no real photo texture is available. */
  placeholderEmoji?: string;
}

type Custom = Pick<GiftCustomization, "color" | "accessory" | "ribbonColor" | "charm" | "engraving" | "scale">;

function accMatchers(accessory: string) {
  const a = (accessory || "").toLowerCase();
  const none = a === "" || a.startsWith("tanpa");
  return {
    none,
    bow: !none && /(ribbon|bow)/.test(a),
    heart: !none && /heart/.test(a),
    star: !none && /star/.test(a),
    pearl: !none && /pearl/.test(a),
    charm: !none && /(little charm|charm|tag)/.test(a),
  };
}

export function makeBow(color: string, size = 1): THREE.Group {
  const g = new THREE.Group();
  for (const s of [-1, 1]) {
    const loop = at(sph(0.11 * size, color, { rough: 0.55 }), s * 0.105 * size, 0, 0);
    loop.scale.set(1.15, 0.78, 0.5);
    g.add(loop);
    g.add(at(cone(0.05 * size, 0.17 * size, color, { seg: 10 }), s * 0.075 * size, -0.115 * size, -0.01, Math.PI, 0, s * 0.35));
  }
  g.add(at(sph(0.05 * size, darken(color, 0.14), { rough: 0.5 }), 0, 0, 0.02));
  return g;
}

function makePearls(count: number, radius: number, color = "#FFF6EC"): THREE.Group {
  const g = new THREE.Group();
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2;
    g.add(at(sph(0.026, color, { rough: 0.3 }), Math.cos(a) * radius, 0, Math.sin(a) * radius));
  }
  return g;
}

/** A framed picture (photo texture or a cute pastel placeholder) centered on its origin, facing +z. */
export function makeFramedPhoto(w: number, h: number, frameColor: string, photoTexture: THREE.Texture | null | undefined, emoji = "💗"): THREE.Group {
  const g = new THREE.Group();
  const frameDepth = 0.07;
  const frameMesh = rbox(w + 0.12, h + 0.12, frameDepth, 0.035, frameColor);
  g.add(frameMesh);
  const tex = photoTexture ?? makePlaceholderPhoto(emoji);
  const material = new THREE.MeshBasicMaterial({ map: tex, toneMapped: false });
  if (!photoTexture) material.userData.own = true; // placeholder textures are per-instance
  const photo = new THREE.Mesh(new THREE.PlaneGeometry(w, h), material);
  photo.position.z = frameDepth / 2 + 0.004;
  g.add(photo);
  return g;
}

export function createGiftModel(modelType: GiftModelType, customInput: Partial<Custom> | null | undefined, opts: GiftModelOpts = {}): THREE.Group {
  const c: Custom = {
    color: customInput?.color || "#F8DCE8",
    accessory: customInput?.accessory ?? "Heart Ribbon",
    ribbonColor: customInput?.ribbonColor || "#E98FAE",
    charm: customInput?.charm ?? "Heart",
    engraving: customInput?.engraving ?? "",
    scale: typeof customInput?.scale === "number" ? customInput.scale : 1,
  };
  const color = c.color;
  const ribbon = c.ribbonColor;
  const light = lighten(color, 0.5);
  const dark = darken(color, 0.15);
  const acc = accMatchers(c.accessory);
  const g = new THREE.Group();
  g.name = `gift-${modelType}`;

  switch (modelType) {
    case "teddy": {
      // legs
      for (const s of [-1, 1]) {
        const leg = at(sph(0.12, color), s * 0.145, 0.13, 0.1);
        leg.scale.set(1, 0.95, 1.32);
        g.add(leg);
        g.add(at(sph(0.065, light), s * 0.145, 0.12, 0.235));
      }
      // torso + belly
      const torso = at(sph(0.275, color, { ws: 20, hs: 14 }), 0, 0.4, 0);
      torso.scale.set(1, 1.06, 0.9);
      g.add(torso);
      const belly = at(sph(0.195, light), 0, 0.39, 0.095);
      belly.scale.set(0.95, 1.05, 0.7);
      g.add(belly);
      // arms
      for (const s of [-1, 1]) {
        g.add(at(capsule(0.085, 0.2, color), s * 0.31, 0.47, 0.06, 0, 0, s * 0.75));
        g.add(at(sph(0.08, color), s * 0.39, 0.37, 0.1));
        g.add(at(sph(0.05, light), s * 0.4, 0.36, 0.155));
      }
      // head
      const head = new THREE.Group();
      head.position.set(0, 0.79, 0);
      g.add(head);
      head.add(sph(0.225, color, { ws: 20, hs: 14 }));
      for (const s of [-1, 1]) {
        head.add(at(sph(0.086, color), s * 0.165, 0.18, -0.02));
        head.add(at(sph(0.05, light), s * 0.165, 0.18, 0.028));
        head.add(at(sph(0.03, "#3B2C38"), s * 0.09, 0.045, 0.195));
        head.add(at(sph(0.012, "#FFFFFF", { basic: true }), s * 0.09 + 0.01, 0.058, 0.222));
        const blush = at(sph(0.04, "#FF8FAE", { transparent: true, opacity: 0.5 }), s * 0.15, -0.035, 0.17, 0, s * 0.45, 0);
        blush.scale.set(1.2, 0.65, 0.3);
        head.add(blush);
      }
      const snout = at(sph(0.1, light), 0, -0.05, 0.185);
      snout.scale.set(1.12, 0.8, 0.8);
      head.add(snout);
      head.add(at(sph(0.036, "#5A4048"), 0, -0.025, 0.265));
      head.add(at(torus(0.035, 0.01, "#8A5A68", { arc: Math.PI, ts: 10 }), 0, -0.085, 0.255, 0, 0, Math.PI));
      // accessories around the neck
      if (acc.bow) {
        g.add(at(torus(0.165, 0.045, ribbon, { ts: 24 }), 0, 0.59, 0, Math.PI / 2 - 0.12));
        g.add(at(makeBow(ribbon, 0.85), 0.12, 0.555, 0.19, 0.1, 0.2, -0.3));
      }
      if (acc.heart) g.add(at(heartMesh(0.15, acc.bow ? ribbon : "#F06E92", 0.06), 0.0, 0.47, 0.235));
      if (acc.star) g.add(at(starMesh(0.14, "#F4CE7A", 0.05, { metal: 0.4, rough: 0.35 }), 0.02, 0.465, 0.24));
      if (acc.pearl) {
        const pearls = makePearls(10, 0.165);
        pearls.position.set(0, 0.585, 0);
        g.add(pearls);
      }
      break;
    }
    case "bunny_plush": {
      for (const s of [-1, 1]) {
        const leg = at(sph(0.115, color), s * 0.14, 0.12, 0.1);
        leg.scale.set(1, 0.9, 1.45);
        g.add(leg);
        g.add(at(sph(0.06, light), s * 0.14, 0.13, 0.25));
      }
      const torso = at(sph(0.255, color, { ws: 20, hs: 14 }), 0, 0.4, 0);
      torso.scale.set(0.95, 1.15, 0.88);
      g.add(torso);
      const belly = at(sph(0.175, light), 0, 0.37, 0.09);
      belly.scale.set(0.9, 1.1, 0.7);
      g.add(belly);
      for (const s of [-1, 1]) {
        g.add(at(capsule(0.075, 0.16, color), s * 0.27, 0.46, 0.08, 0, 0, s * 0.85));
        g.add(at(sph(0.07, color), s * 0.33, 0.36, 0.15));
      }
      const head = new THREE.Group();
      head.position.set(0, 0.82, 0);
      g.add(head);
      head.add(sph(0.21, color, { ws: 20, hs: 14 }));
      for (const s of [-1, 1]) {
        const ear = at(capsule(0.062, 0.3, color, { rad: 12, cap: 5 }), s * 0.09, 0.34, -0.03, -0.1, 0, s * 0.16);
        head.add(ear);
        head.add(at(capsule(0.034, 0.24, "#F7B8CB", { rad: 10, cap: 4 }), s * 0.09, 0.34, 0.012, -0.1, 0, s * 0.16));
        head.add(at(sph(0.03, "#3B2C38"), s * 0.088, 0.02, 0.18));
        head.add(at(sph(0.012, "#FFFFFF", { basic: true }), s * 0.088 + 0.01, 0.033, 0.205));
        const blush = at(sph(0.04, "#FF8FAE", { transparent: true, opacity: 0.5 }), s * 0.14, -0.045, 0.158, 0, s * 0.45, 0);
        blush.scale.set(1.2, 0.65, 0.3);
        head.add(blush);
      }
      head.add(at(sph(0.028, "#F08CA8"), 0, -0.03, 0.2));
      head.add(at(torus(0.028, 0.009, "#B06A7E", { arc: Math.PI, ts: 10 }), 0, -0.07, 0.196, 0, 0, Math.PI));
      if (acc.bow) g.add(at(makeBow(ribbon, 0.8), 0.13, 0.6, 0.13, 0.1, 0.3, -0.35));
      if (acc.heart) g.add(at(heartMesh(0.13, ribbon, 0.05), 0, 0.5, 0.2));
      if (acc.star) g.add(at(starMesh(0.12, "#F4CE7A", 0.04), 0, 0.5, 0.2));
      if (acc.pearl) {
        const pearls = makePearls(10, 0.15);
        pearls.position.set(0, 0.62, 0);
        g.add(pearls);
      }
      break;
    }
    case "bouquet": {
      // wrap
      g.add(at(cyl(0.27, 0.06, 0.42, "#FFF7EE", { rough: 0.7 }), 0, 0.28, 0, 0, 0.0, 0));
      g.add(at(torus(0.24, 0.028, lighten(color, 0.55), { ts: 22 }), 0, 0.455, 0, Math.PI / 2));
      // leaves
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + 0.3;
        const leaf = at(sph(0.1, "#9CCFA9", { rough: 0.8 }), Math.cos(a) * 0.2, 0.47, Math.sin(a) * 0.2, 0.5, -a, 0);
        leaf.scale.set(1.2, 0.3, 0.6);
        g.add(leaf);
      }
      // flowers dome
      const petals = [color, lighten(color, 0.35), ribbon, "#FFFFFF", "#F7D08A", lighten(color, 0.15), "#E8DDF8"];
      const spots: [number, number, number][] = [
        [0, 0.66, 0],
        [0.14, 0.62, 0.05],
        [-0.14, 0.63, 0.04],
        [0.06, 0.61, 0.14],
        [-0.07, 0.6, -0.13],
        [0.03, 0.59, -0.15],
        [-0.17, 0.57, -0.06],
        [0.18, 0.56, -0.05],
      ];
      spots.forEach(([x, y, z], i) => {
        const col = petals[i % petals.length];
        const bloom = new THREE.Group();
        bloom.position.set(x, y, z);
        for (let p = 0; p < 5; p++) {
          const a = (p / 5) * Math.PI * 2 + i;
          bloom.add(at(sph(0.058, col, { ws: 10, hs: 8 }), Math.cos(a) * 0.06, 0.02, Math.sin(a) * 0.06));
        }
        bloom.add(at(sph(0.042, "#FFD36E"), 0, 0.05, 0));
        g.add(bloom);
      });
      g.add(at(torus(0.105, 0.03, ribbon, { ts: 20 }), 0, 0.22, 0, Math.PI / 2 - 0.15));
      g.add(at(makeBow(ribbon, 0.75), 0.02, 0.23, 0.16, 0.15, 0, 0));
      if (acc.heart) g.add(at(heartMesh(0.12, ribbon, 0.05), 0, 0.14, 0.17));
      if (acc.pearl) g.add(at(sph(0.035, "#FFF6EC", { rough: 0.25 }), 0.1, 0.24, 0.13));
      break;
    }
    case "gift_box": {
      g.add(at(rbox(0.52, 0.36, 0.52, 0.05, color), 0, 0.18, 0));
      g.add(at(rbox(0.56, 0.11, 0.56, 0.045, lighten(color, 0.1)), 0, 0.405, 0));
      // ribbons
      g.add(at(box(0.11, 0.02, 0.57, ribbon), 0, 0.465, 0));
      g.add(at(box(0.57, 0.02, 0.11, ribbon), 0, 0.466, 0));
      g.add(at(box(0.11, 0.37, 0.02, ribbon), 0, 0.185, 0.262));
      g.add(at(box(0.11, 0.37, 0.02, ribbon), 0, 0.185, -0.262));
      g.add(at(box(0.02, 0.37, 0.11, ribbon), 0.262, 0.185, 0));
      g.add(at(box(0.02, 0.37, 0.11, ribbon), -0.262, 0.185, 0));
      // bow on top
      const bow = makeBow(ribbon, 1.35);
      bow.position.set(0, 0.56, 0);
      bow.rotation.x = -0.25;
      g.add(bow);
      if (acc.heart) g.add(at(heartMesh(0.13, "#F06E92", 0.05), 0, 0.25, 0.268));
      if (acc.star) g.add(at(starMesh(0.15, "#F4CE7A", 0.045, { metal: 0.4, rough: 0.35 }), 0.16, 0.3, 0.27));
      if (acc.charm) g.add(at(heartMesh(0.1, "#FFFFFF", 0.04), 0, 0.09, 0.275));
      if (acc.pearl) {
        const pearls = makePearls(12, 0.29);
        pearls.position.set(0, 0.405, 0);
        g.add(pearls);
      }
      break;
    }
    case "music_box": {
      g.add(at(rbox(0.46, 0.24, 0.36, 0.045, color), 0, 0.12, 0));
      g.add(at(rbox(0.42, 0.03, 0.34, 0.02, light), 0, 0.075, 0.185));
      g.add(at(cyl(0.055, 0.055, 0.5, "#F4CE7A", { metal: 0.6, rough: 0.3, seg: 14 }), 0, 0.215, -0.06, 0, 0, Math.PI / 2));
      // open lid hinged at the back
      const lid = new THREE.Group();
      lid.position.set(0, 0.24, -0.18);
      lid.rotation.x = -1.05;
      lid.add(at(rbox(0.46, 0.05, 0.36, 0.04, color), 0, 0.025, 0.18));
      lid.add(at(rbox(0.36, 0.02, 0.26, 0.03, lighten(color, 0.35)), 0, 0.045, 0.18));
      lid.add(at(heartMesh(0.11, ribbon, 0.035), 0, 0.07, 0.18, -Math.PI / 2));
      g.add(lid);
      // twirling dancer
      const dancer = new THREE.Group();
      dancer.position.set(0, 0.23, 0.04);
      dancer.add(at(cyl(0.03, 0.09, 0.16, "#F8DCE8"), 0, 0.08, 0));
      dancer.add(at(sph(0.05, "#FFE6D5"), 0, 0.21, 0));
      dancer.add(at(sph(0.055, "#C7B2EC"), 0, 0.24, -0.015));
      dancer.add(at(capsule(0.02, 0.1, "#FFE6D5"), -0.1, 0.21, 0, 0, 0, 1.1));
      dancer.add(at(capsule(0.02, 0.1, "#FFE6D5"), 0.1, 0.21, 0, 0, 0, -1.1));
      g.add(dancer);
      // crank
      g.add(at(cyl(0.022, 0.022, 0.12, "#E3B85E", { metal: 0.5 }), 0.29, 0.14, 0, 0, 0, Math.PI / 2));
      g.add(at(sph(0.04, "#E3B85E", { metal: 0.5 }), 0.33, 0.11, 0.05));
      g.add(at(torus(0.085, 0.024, ribbon, { ts: 18 }), 0, 0.12, 0.185, 0, 0, 0));
      g.add(at(makeBow(ribbon, 0.65), 0, 0.13, 0.2));
      if (acc.pearl) {
        const pearls = makePearls(10, 0.235);
        pearls.scale.set(1, 1, 0.78);
        pearls.position.set(0, 0.245, 0);
        g.add(pearls);
      }
      break;
    }
    case "photo_frame": {
      const pic = makeFramedPhoto(0.4, 0.5, color, opts.photoTexture, opts.placeholderEmoji ?? "💗");
      pic.position.set(0, 0.36, 0);
      pic.rotation.x = -0.14;
      g.add(pic);
      g.add(at(rbox(0.2, 0.03, 0.2, 0.02, darken(color, 0.08)), 0, 0.02, 0.0));
      g.add(at(box(0.06, 0.42, 0.03, darken(color, 0.12)), 0, 0.22, -0.16, 0.55, 0, 0));
      if (acc.bow) g.add(at(makeBow(ribbon, 0.6), 0.15, 0.6, 0.0, -0.14, 0, -0.35));
      if (acc.heart) g.add(at(heartMesh(0.12, ribbon, 0.04), 0, 0.065, 0.12, -0.2));
      if (acc.charm) g.add(at(starMesh(0.1, "#F4CE7A", 0.035), -0.17, 0.58, 0.0, -0.14));
      break;
    }
    case "mug": {
      g.add(at(cyl(0.175, 0.155, 0.27, color, { seg: 24 }), 0, 0.135, 0));
      g.add(at(torus(0.175, 0.022, lighten(color, 0.3), { ts: 26 }), 0, 0.268, 0, Math.PI / 2));
      g.add(at(cyl(0.15, 0.15, 0.02, "#8A5A48", { rough: 0.4 }), 0, 0.262, 0));
      g.add(at(torus(0.085, 0.03, color, { arc: Math.PI, ts: 16, rs: 10 }), 0.17, 0.14, 0, 0, 0, -Math.PI / 2));
      g.add(at(heartMesh(0.13, ribbon, 0.035), 0, 0.14, 0.166, 0, 0, 0));
      if (acc.charm) g.add(at(starMesh(0.07, "#F4CE7A", 0.03), 0.06, 0.16, 0.176));
      if (acc.pearl) g.add(at(sph(0.03, "#FFF6EC", { rough: 0.25 }), -0.075, 0.2, 0.162));
      break;
    }
    case "ring": {
      // cushion
      g.add(at(cyl(0.3, 0.33, 0.09, "#F4B6C8", { rough: 0.6, seg: 24 }), 0, 0.045, 0));
      g.add(at(torus(0.31, 0.02, "#F4CE7A", { metal: 0.6, rough: 0.3, ts: 26 }), 0, 0.09, 0, Math.PI / 2));
      const gold = /silver|putih|white/i.test(c.color) ? "#E6E6F0" : color;
      const band = torus(0.17, 0.045, gold, { metal: 0.75, rough: 0.25, ts: 28, rs: 10 });
      band.position.set(0, 0.29, 0);
      band.rotation.x = 0.35;
      g.add(band);
      const gemColor = acc.star ? "#FFF6EC" : acc.pearl ? "#FFFFFF" : "#F06E92";
      if (acc.star) g.add(at(starMesh(0.17, gemColor, 0.07, { rough: 0.2, metal: 0.2, emissive: "#FFFFFF", emissiveIntensity: 0.15 }), 0, 0.49, 0.02, 0.35));
      else g.add(at(heartMesh(0.17, gemColor, 0.07, { rough: 0.2, metal: 0.2, emissive: "#FF9DB8", emissiveIntensity: 0.15 }), 0, 0.5, 0.03, 0.35));
      for (const s of [-1, 1]) g.add(at(sph(0.03, "#FFFFFF", { rough: 0.2, metal: 0.4 }), s * 0.07, 0.455, 0.0, 0.35));
      g.add(at(makeBow(ribbon, 0.55), 0.21, 0.12, 0.16, -0.3, 0.4, 0.2));
      break;
    }
    case "necklace": {
      // display bust
      g.add(at(cyl(0.26, 0.3, 0.1, lighten(color, 0.35), { rough: 0.7, seg: 24 }), 0, 0.05, 0));
      g.add(at(sph(0.21, "#FFF4EC", { rough: 0.7 }), 0, 0.28, 0));
      (g.children[g.children.length - 1] as THREE.Mesh).scale.set(1.1, 0.85, 0.72);
      g.add(at(cyl(0.1, 0.12, 0.22, "#FFF4EC", { rough: 0.7, seg: 18 }), 0, 0.47, 0));
      const metal = /silver|perak|putih|white/i.test(color) ? "#E6E6F0" : color;
      const chain = torus(0.2, 0.02, metal, { metal: 0.75, rough: 0.28, ts: 28 });
      chain.position.set(0, 0.4, 0.02);
      chain.rotation.x = 1.25;
      g.add(chain);
      g.add(at(sph(0.035, metal, { metal: 0.7, rough: 0.3 }), 0, 0.235, 0.2));
      if (acc.star) g.add(at(starMesh(0.19, "#F4CE7A", 0.06, { metal: 0.6, rough: 0.3 }), 0, 0.13, 0.215));
      else if (acc.pearl) g.add(at(sph(0.075, "#FFF8F0", { rough: 0.2, metal: 0.2 }), 0, 0.13, 0.215));
      else g.add(at(heartMesh(0.2, "#F06E92", 0.07, { rough: 0.25, metal: 0.25, emissive: "#FF9DB8", emissiveIntensity: 0.12 }), 0, 0.14, 0.215));
      if (acc.pearl) {
        const pearls = makePearls(12, 0.205, "#FFF6EC");
        pearls.position.set(0, 0.4, 0.02);
        pearls.rotation.x = 1.25;
        g.add(pearls);
      }
      break;
    }
    case "bracelet": {
      g.add(at(cyl(0.3, 0.32, 0.06, "#FFF7F0", { rough: 0.7, seg: 24 }), 0, 0.03, 0));
      const beads = 14;
      for (let i = 0; i < beads; i++) {
        const a = (i / beads) * Math.PI * 2;
        const col = i % 3 === 0 ? "#FFF6EC" : i % 3 === 1 ? color : ribbon;
        g.add(at(sph(0.052, col, { rough: i % 3 === 0 ? 0.25 : 0.5, metal: i % 3 === 0 ? 0.2 : 0.05 }), Math.cos(a) * 0.2, 0.1 + Math.sin(i * 1.7) * 0.012, Math.sin(a) * 0.2));
      }
      g.add(at(heartMesh(0.13, acc.star ? "#F4CE7A" : acc.bow ? ribbon : "#F06E92", 0.05, acc.star ? { metal: 0.5, rough: 0.3 } : {}), 0, 0.11, 0.25, 0.25));
      g.add(at(sph(0.03, "#F4CE7A", { metal: 0.6 }), 0, 0.17, 0.21));
      break;
    }
    case "watch": {
      const metal = /putih|white/i.test(color) ? "#E6E6F0" : "#F4CE7A";
      const strap = torus(0.2, 0.05, color, { rough: 0.6, ts: 26, rs: 10 });
      strap.position.set(0, 0.34, 0);
      strap.rotation.x = 0.15;
      strap.scale.set(1, 1.2, 1);
      g.add(strap);
      const face = cyl(0.17, 0.17, 0.07, "#FFFFFF", { seg: 26 });
      face.position.set(0, 0.32, 0.06);
      face.rotation.x = Math.PI / 2;
      g.add(face);
      g.add(at(torus(0.17, 0.03, metal, { metal: 0.7, rough: 0.28, ts: 26 }), 0, 0.32, 0.1));
      g.add(at(box(0.022, 0.1, 0.015, "#5A4452"), 0, 0.355, 0.1));
      g.add(at(box(0.075, 0.022, 0.015, "#5A4452"), 0.03, 0.32, 0.1));
      g.add(at(sph(0.022, "#E98FAE"), 0, 0.32, 0.106));
      g.add(at(cyl(0.03, 0.03, 0.05, metal, { metal: 0.6, seg: 12 }), 0.2, 0.32, 0.08, 0, 0, Math.PI / 2));
      // little stand
      g.add(at(cyl(0.16, 0.2, 0.05, "#F8DCE8", { rough: 0.6, seg: 20 }), 0, 0.025, 0));
      g.add(at(cyl(0.035, 0.035, 0.16, "#E3C7D2", { rough: 0.6, seg: 10 }), 0, 0.11, -0.02));
      if (acc.heart) g.add(at(heartMesh(0.09, ribbon, 0.035), 0.0, 0.68, 0.05));
      if (acc.star) g.add(at(starMesh(0.1, "#F4CE7A", 0.035), 0.02, 0.68, 0.05));
      break;
    }
    case "keychain": {
      g.add(at(cyl(0.22, 0.24, 0.06, "#FFF7F0", { rough: 0.7, seg: 22 }), 0, 0.03, 0));
      const ring = torus(0.11, 0.026, "#E3B85E", { metal: 0.75, rough: 0.28, ts: 26 });
      ring.position.set(0, 0.58, 0);
      ring.rotation.x = 0.3;
      g.add(ring);
      g.add(at(cyl(0.02, 0.02, 0.16, "#E3B85E", { metal: 0.7 }), 0, 0.45, 0.0));
      g.add(at(sph(0.035, "#E3B85E", { metal: 0.7 }), 0, 0.38, 0.0));
      g.add(at(heartMesh(0.22, color, 0.08, { rough: 0.4 }), 0, 0.24, 0, 0, 0, 0.08));
      if (acc.star) g.add(at(starMesh(0.13, ribbon, 0.05), 0.14, 0.33, 0.01, 0, 0, -0.35));
      if (acc.charm || acc.heart) g.add(at(heartMesh(0.1, lighten(color, 0.4), 0.04), -0.14, 0.3, 0.01, 0, 0, 0.4));
      if (acc.pearl) g.add(at(sph(0.04, "#FFF6EC", { rough: 0.25 }), 0, 0.71, 0));
      break;
    }
    case "letter": {
      const env = new THREE.Group();
      env.position.set(0, 0.3, 0);
      env.rotation.x = -0.35;
      env.add(at(rbox(0.54, 0.34, 0.04, 0.015, color), 0, 0, 0));
      env.add(at(cone(0.2, 0.02, lighten(color, 0.4), { seg: 3 }), 0, 0.085, 0.024, Math.PI, 0, 0));
      env.children[env.children.length - 1].scale.set(1.35, 1, 1.25);
      env.add(at(cone(0.14, 0.02, darken(color, 0.06), { seg: 3 }), 0, -0.15, 0.024, 0, 0, 0));
      env.children[env.children.length - 1].scale.set(1.5, 1, 1.15);
      if (!acc.star) env.add(at(heartMesh(0.15, "#E85D7C", 0.045), 0, -0.01, 0.04));
      else env.add(at(starMesh(0.15, "#F4CE7A", 0.045, { metal: 0.5, rough: 0.3 }), 0, -0.01, 0.04));
      env.add(at(makeBow(ribbon, 0.55), 0.17, 0.13, 0.03, 0, 0.2, -0.4));
      env.add(at(sph(0.035, "#F4CE7A", { metal: 0.6 }), -0.18, 0.1, 0.03));
      g.add(env);
      g.add(at(rbox(0.4, 0.045, 0.3, 0.02, lighten(color, 0.4)), 0, 0.025, 0.06));
      if (acc.pearl) {
        for (let i = 0; i < 5; i++) g.add(at(sph(0.022, "#FFF6EC", { rough: 0.25 }), -0.2 + i * 0.1, 0.055, 0.2));
      }
      break;
    }
    case "hair_clip": {
      g.add(at(cyl(0.24, 0.26, 0.05, "#FFF7F0", { rough: 0.7, seg: 22 }), 0, 0.025, 0));
      const bow = makeBow(color, 1.9);
      bow.position.set(0, 0.36, 0.02);
      bow.rotation.x = -0.15;
      g.add(bow);
      g.add(at(cyl(0.05, 0.05, 0.06, "#FFF6EC", { rough: 0.25 }), 0, 0.37, 0.12));
      if (acc.bow) g.add(at(makeBow(ribbon, 0.55), 0.21, 0.24, 0.04, 0, 0.2, -0.3));
      if (acc.pearl) {
        for (let i = 0; i < 3; i++) g.add(at(sph(0.032, "#FFF6EC", { rough: 0.25 }), -0.09 + i * 0.09, 0.29 + (i === 1 ? -0.03 : 0), 0.09));
      }
      // clip bar
      g.add(at(rbox(0.26, 0.035, 0.05, 0.015, "#C7B2EC"), 0, 0.1, -0.08, 0.2));
      break;
    }
    default: {
      g.add(at(rbox(0.4, 0.4, 0.4, 0.08, color), 0, 0.2, 0));
      break;
    }
  }

  g.scale.setScalar(c.scale || 1);
  return g;
}
