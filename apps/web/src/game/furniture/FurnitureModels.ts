import * as THREE from "three";
import type { FurnitureModelType } from "@little-us/shared";
import { at, box, capsule, cone, cyl, darken, heartMesh, heartGeometry, lighten, mat, rbox, sph, starMesh, torus } from "../utils";

const WOOD = "#E3C3A2";
const WOOD_DARK = "#C9A17D";
const WHITE = "#FFFBF7";
const GOLD = "#EFC97E";
const GLASS = "#D7ECF6";
const DARK = "#5A4653";

/** Build a little flower with a stem. */
function flower(x: number, y: number, z: number, petal: string, stem = 0.34, size = 0.075): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.add(at(cyl(0.018, 0.022, stem, "#8CC79E", { seg: 6 }), 0, stem / 2, 0));
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    g.add(at(sph(size, petal, { ws: 10, hs: 8 }), Math.cos(a) * size * 0.85, stem + 0.02, Math.sin(a) * size * 0.85));
  }
  g.add(at(sph(size * 0.7, "#FFD36E"), 0, stem + 0.05, 0));
  return g;
}

function leafBlob(x: number, y: number, z: number, sy: number, sx = 0.14, color = "#9ED2AC"): THREE.Mesh {
  const m = at(sph(0.16, color, { ws: 10, hs: 8 }), x, y, z);
  m.scale.set(sx / 0.16, sy, 0.5);
  return m;
}

function bookRow(parent: THREE.Object3D, x0: number, x1: number, y: number, z: number, colors: string[], seed = 1): void {
  let x = x0;
  let i = seed;
  while (x < x1 - 0.06) {
    const w = 0.06 + ((i * 37) % 5) * 0.012;
    const h = 0.3 + ((i * 53) % 7) * 0.03;
    parent.add(at(rbox(w, h, 0.22, 0.012, colors[i % colors.length]), x + w / 2, y + h / 2, z));
    if (i % 4 === 0) parent.add(at(box(w * 0.7, 0.035, 0.005, "rgba(255,255,255,0.5)"), x + w / 2, y + h * 0.72, z + 0.113));
    x += w + 0.012;
    i++;
  }
}

export function createFurnitureModel(modelType: FurnitureModelType | string, colorInput?: string): THREE.Group {
  const color = colorInput || "#F8DCE8";
  const light = lighten(color, 0.38);
  const dark = darken(color, 0.14);
  const g = new THREE.Group();
  g.name = `furniture-${modelType}`;

  switch (modelType) {
    case "sofa": {
      // legs
      for (const sx of [-1.12, 1.12]) for (const sz of [-0.4, 0.4]) g.add(at(cyl(0.06, 0.045, 0.16, WOOD_DARK, { seg: 10 }), sx, 0.08, sz));
      // base & arms & back
      g.add(at(rbox(2.7, 0.46, 1.08, 0.16, color), 0, 0.38, 0));
      g.add(at(rbox(0.36, 0.86, 1.1, 0.17, lighten(color, 0.12)), -1.3, 0.66, 0));
      g.add(at(rbox(0.36, 0.86, 1.1, 0.17, lighten(color, 0.12)), 1.3, 0.66, 0));
      g.add(at(rbox(2.72, 0.98, 0.36, 0.17, color), 0, 0.92, -0.44));
      // back cushions
      for (const x of [-0.82, 0, 0.82]) {
        const c = at(rbox(0.78, 0.62, 0.22, 0.1, light), x, 0.93, -0.18);
        c.rotation.x = -0.12;
        g.add(c);
      }
      // seat cushions
      for (const x of [-0.82, 0, 0.82]) g.add(at(rbox(0.78, 0.2, 0.86, 0.09, light), x, 0.68, 0.08));
      // throw pillows
      g.add(at(heartMesh(0.42, "#FFF6EC", 0.14), -0.86, 0.98, -0.02, -0.28, 0.28, 0.1));
      g.add(at(heartMesh(0.34, "#F4A6C0", 0.12), 0.95, 0.95, 0.0, -0.25, -0.35, -0.15));
      // throw blanket
      g.add(at(rbox(0.6, 0.06, 0.84, 0.03, "#FFF0D5"), 0.42, 0.795, 0.1));
      break;
    }
    case "coffee_table": {
      g.add(at(rbox(1.5, 0.1, 0.82, 0.04, WOOD), 0, 0.52, 0));
      for (const sx of [-0.62, 0.62]) for (const sz of [-0.3, 0.3]) g.add(at(cyl(0.045, 0.04, 0.5, WOOD_DARK, { seg: 10 }), sx, 0.25, sz));
      g.add(at(rbox(1.3, 0.05, 0.64, 0.02, lighten(WOOD, 0.25)), 0, 0.2, 0));
      // mug, book, vase
      g.add(at(cyl(0.075, 0.065, 0.13, "#FFFFFF", { seg: 14 }), 0.36, 0.635, 0.12));
      g.add(at(torus(0.05, 0.016, "#FFFFFF", { arc: Math.PI, ts: 10 }), 0.445, 0.64, 0.12, 0, 0, -Math.PI / 2));
      g.add(at(cyl(0.07, 0.07, 0.02, "#B9805F"), 0.36, 0.7, 0.12));
      g.add(at(rbox(0.34, 0.06, 0.26, 0.02, color), -0.24, 0.6, -0.05, 0, 0.25, 0));
      g.add(at(rbox(0.32, 0.045, 0.24, 0.02, lighten(color, 0.4)), -0.24, 0.65, -0.05, 0, 0.12, 0));
      g.add(at(cyl(0.06, 0.08, 0.16, "#E6D4EE", { seg: 12 }), 0.0, 0.65, -0.2));
      g.add(flower(0.0, 0.72, -0.2, "#F4A6C0", 0.16, 0.052));
      break;
    }
    case "tv": {
      g.add(at(rbox(2.1, 0.46, 0.5, 0.06, color), 0, 0.3, 0));
      for (const sx of [-0.9, 0.9]) for (const sz of [-0.16, 0.16]) g.add(at(cyl(0.04, 0.035, 0.1, WOOD_DARK, { seg: 8 }), sx, 0.05, sz));
      g.add(at(box(0.85, 0.03, 0.012, lighten(WOOD, 0.3)), -0.45, 0.3, 0.252));
      g.add(at(box(0.85, 0.03, 0.012, lighten(WOOD, 0.3)), 0.45, 0.3, 0.252));
      g.add(at(sph(0.028, GOLD), -0.45, 0.3, 0.265));
      g.add(at(sph(0.028, GOLD), 0.45, 0.3, 0.265));
      // TV
      g.add(at(rbox(0.5, 0.06, 0.28, 0.02, DARK), 0, 0.56, 0));
      g.add(at(box(0.14, 0.16, 0.08, DARK), 0, 0.66, 0));
      g.add(at(rbox(1.9, 1.1, 0.1, 0.05, "#4A3F52"), 0, 1.3, 0));
      const screenTex = screenGradient();
      screenTex.userData.own = true;
      const screenMat = new THREE.MeshBasicMaterial({ map: screenTex, toneMapped: false });
      screenMat.userData.own = true;
      const screen = new THREE.Mesh(new THREE.PlaneGeometry(1.74, 0.94), screenMat);
      screen.position.set(0, 1.3, 0.056);
      g.add(screen);
      g.add(at(heartMesh(0.2, "#FFFFFF", 0.04, { transparent: true, opacity: 0.75, basic: true }), 0, 1.33, 0.066));
      // little speaker + remote
      g.add(at(rbox(0.2, 0.1, 0.14, 0.03, light), 1.24, 0.56, 0.02));
      g.add(at(rbox(0.08, 0.03, 0.18, 0.012, "#FFFFFF"), -0.75, 0.54, 0.12, 0, 0.4, 0));
      break;
    }
    case "bookshelf": {
      g.add(at(rbox(1.5, 2.15, 0.08, 0.02, darken(color, 0.1)), 0, 1.075, -0.2));
      g.add(at(rbox(0.1, 2.15, 0.46, 0.02, color), -0.72, 1.075, 0));
      g.add(at(rbox(0.1, 2.15, 0.46, 0.02, color), 0.72, 1.075, 0));
      g.add(at(rbox(1.54, 0.1, 0.48, 0.02, color), 0, 2.14, 0));
      const shelves = [0.12, 0.62, 1.1, 1.58, 2.04];
      for (const y of shelves) g.add(at(rbox(1.42, 0.07, 0.44, 0.015, lighten(color, 0.15)), 0, y, 0));
      const bookColors = ["#F8DCE8", "#E8DDF8", "#DDF0DE", "#FFF0D5", "#C7D9F5", "#F4B6C8", "#C7B2EC", "#A8D8C0", "#F7D08A", "#F5A9A0"];
      bookRow(g, -0.64, 0.12, 0.155, 0.02, bookColors, 1);
      bookRow(g, -0.2, 0.64, 0.655, 0.02, bookColors, 6);
      bookRow(g, -0.64, 0.3, 1.135, 0.02, bookColors, 11);
      // decor items
      g.add(at(sph(0.1, "#E6D4EE"), 0.45, 0.705, 0.02));
      g.add(flower(0.45, 0.78, 0.02, "#F4A6C0", 0.14, 0.05));
      g.add(at(rbox(0.3, 0.22, 0.24, 0.03, "#FFF6EC"), 0.42, 1.24, 0.02));
      g.add(at(heartMesh(0.18, "#F4A6C0", 0.05), 0.42, 1.24, 0.15));
      g.add(at(cyl(0.09, 0.11, 0.16, "#F3D7C4", { seg: 12 }), 0.42, 2.25, 0.02));
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        g.add(at(sph(0.16, i % 2 ? "#9CCFA9" : "#B7DFC0"), 0.42 + Math.cos(a) * 0.13, 2.42, 0.02 + Math.sin(a) * 0.1));
      }
      g.add(at(heartMesh(0.2, "#F4B6C8", 0.05), -0.4, 0.2, 0.04));
      break;
    }
    case "rug": {
      const outer = new THREE.Mesh(heartGeometry(3.1, 0.05), mat(color));
      outer.rotation.x = -Math.PI / 2;
      outer.position.y = 0.03;
      outer.receiveShadow = true;
      g.add(outer);
      const inner = new THREE.Mesh(heartGeometry(2.2, 0.05), mat(lighten(color, 0.5)));
      inner.rotation.x = -Math.PI / 2;
      inner.position.set(0, 0.05, 0.02);
      g.add(inner);
      const core = new THREE.Mesh(heartGeometry(1.15, 0.05), mat("#FFFFFF"));
      core.rotation.x = -Math.PI / 2;
      core.position.set(0, 0.065, 0.03);
      g.add(core);
      break;
    }
    case "floor_lamp": {
      g.add(at(cyl(0.3, 0.36, 0.07, WOOD_DARK, { seg: 20 }), 0, 0.035, 0));
      g.add(at(cyl(0.035, 0.045, 1.5, GOLD, { metal: 0.5, rough: 0.35, seg: 10 }), 0, 0.8, 0));
      g.add(at(sph(0.1, GOLD, { metal: 0.5, rough: 0.35 }), 0, 1.56, 0));
      const shade = at(cyl(0.28, 0.46, 0.52, color, { seg: 22, emissive: lighten(color, 0.3), emissiveIntensity: 0.45 }), 0, 1.86, 0);
      g.add(shade);
      g.add(at(torus(0.46, 0.022, light, { ts: 24 }), 0, 1.6, 0, Math.PI / 2));
      g.add(at(torus(0.28, 0.022, light, { ts: 24 }), 0, 2.12, 0, Math.PI / 2));
      g.add(at(cyl(0.015, 0.015, 0.2, GOLD, { seg: 6 }), 0.36, 1.6, 0));
      g.add(at(sph(0.04, GOLD), 0.36, 1.49, 0));
      // soft glow disc
      const glow = new THREE.Mesh(new THREE.CircleGeometry(1.1, 24), mat("#FFF0D5", { transparent: true, opacity: 0.16, basic: true, depthWrite: false }));
      glow.rotation.x = -Math.PI / 2;
      glow.position.y = 0.085;
      g.add(glow);
      break;
    }
    case "plant": {
      g.add(at(cyl(0.32, 0.24, 0.46, "#F6E7DC", { seg: 20 }), 0, 0.23, 0));
      g.add(at(torus(0.32, 0.035, "#EBD5C4", { ts: 24 }), 0, 0.46, 0, Math.PI / 2));
      g.add(at(cyl(0.28, 0.28, 0.04, "#8A6A58", { seg: 18 }), 0, 0.455, 0));
      const stems: [number, number, number, number][] = [
        [0, 0.95, 0, 0.9], [0.25, 0.82, 0.08, 0.6], [-0.25, 0.85, -0.04, -0.6], [0.05, 0.72, 0.25, 0.3], [-0.05, 0.74, -0.25, -0.3], [0.3, 1.05, -0.15, 0.45], [-0.28, 1.08, 0.15, -0.5],
      ];
      stems.forEach(([x, y, z, tilt], i) => {
        g.add(at(cyl(0.02, 0.026, y - 0.42, "#6FA982", { seg: 6 }), x * 0.5, 0.44 + (y - 0.44) / 2, z * 0.5, tilt * 0.3, 0, -x * 0.6));
        const leaf = at(sph(0.3, i % 2 ? color : lighten(color, 0.16), { ws: 12, hs: 8 }), x * 1.25, y, z * 1.25, 0.25 + i * 0.1, i * 1.1, tilt * 0.4);
        leaf.scale.set(1.0, 0.14, 1.35);
        g.add(leaf);
        const rib = at(box(0.025, 0.02, 0.62, lighten(color, 0.45)), x * 1.25, y + 0.045, z * 1.25, 0.25 + i * 0.1, i * 1.1, tilt * 0.4);
        g.add(rib);
      });
      break;
    }
    case "cushion": {
      const h1 = heartMesh(0.62, color, 0.22);
      h1.position.set(0.16, 0.36, 0.02);
      h1.rotation.set(0.32, 0.35, 0.08);
      g.add(h1);
      const h2 = heartMesh(0.54, lighten(color, 0.3), 0.2);
      h2.position.set(-0.28, 0.32, 0.05);
      h2.rotation.set(0.36, -0.4, -0.1);
      g.add(h2);
      const h3 = heartMesh(0.46, "#FFF6EC", 0.18);
      h3.position.set(-0.02, 0.3, 0.22);
      h3.rotation.set(-0.95, 0.1, 0.05);
      g.add(h3);
      break;
    }
    case "bed": {
      // frame
      g.add(at(rbox(2.6, 0.36, 3.6, 0.08, WOOD), 0, 0.22, 0));
      for (const sx of [-1.18, 1.18]) for (const sz of [-1.58, 1.58]) g.add(at(cyl(0.07, 0.06, 0.14, WOOD_DARK, { seg: 10 }), sx, 0.07, sz));
      g.add(at(rbox(2.66, 1.2, 0.2, 0.09, color), 0, 0.82, -1.82));
      // headboard tufting hearts
      for (let i = 0; i < 5; i++) g.add(at(sph(0.07, lighten(color, 0.4)), -0.96 + i * 0.48, 1.2, -1.71));
      // mattress
      g.add(at(rbox(2.44, 0.3, 3.4, 0.11, WHITE), 0, 0.54, 0.02));
      // blanket + fold
      g.add(at(rbox(2.5, 0.2, 2.25, 0.09, color), 0, 0.73, 0.5));
      g.add(at(rbox(2.52, 0.24, 0.42, 0.1, light), 0, 0.75, -0.68));
      for (const sx of [-1.24, 1.24]) g.add(at(rbox(0.08, 0.6, 2.1, 0.035, color), sx, 0.5, 0.52));
      // decorative hearts on blanket
      g.add(at(heartMesh(0.3, WHITE, 0.06, { transparent: true, opacity: 0.85 }), 0.3, 0.84, 0.6, -Math.PI / 2));
      g.add(at(heartMesh(0.2, lighten(color, 0.5), 0.05), -0.55, 0.84, 1.1, -Math.PI / 2));
      // pillows
      for (const sx of [-0.58, 0.58]) {
        const p = at(rbox(1.02, 0.18, 0.64, 0.085, "#FFFFFF"), sx, 0.8, -1.25);
        p.rotation.x = -0.16;
        g.add(p);
      }
      const heartPillow = heartMesh(0.44, "#F4A6C0", 0.14);
      heartPillow.position.set(0, 0.93, -1.1);
      heartPillow.rotation.set(-0.3, 0, 0);
      g.add(heartPillow);
      break;
    }
    case "nightstand": {
      g.add(at(rbox(0.66, 0.52, 0.52, 0.05, WOOD), 0, 0.4, 0));
      for (const sx of [-0.25, 0.25]) for (const sz of [-0.19, 0.19]) g.add(at(cyl(0.035, 0.03, 0.14, WOOD_DARK, { seg: 8 }), sx, 0.07, sz));
      g.add(at(rbox(0.54, 0.19, 0.03, 0.015, lighten(WOOD, 0.25)), 0, 0.5, 0.263));
      g.add(at(sph(0.035, GOLD), 0, 0.5, 0.29));
      g.add(at(rbox(0.54, 0.19, 0.03, 0.015, lighten(WOOD, 0.25)), 0, 0.28, 0.263));
      g.add(at(sph(0.035, GOLD), 0, 0.28, 0.29));
      // little lamp
      g.add(at(cyl(0.09, 0.12, 0.06, "#FFFFFF", { seg: 14 }), -0.14, 0.69, -0.06));
      g.add(at(cyl(0.025, 0.03, 0.22, GOLD, { seg: 8 }), -0.14, 0.82, -0.06));
      g.add(at(cyl(0.14, 0.21, 0.24, color, { seg: 18, emissive: lighten(color, 0.3), emissiveIntensity: 0.45 }), -0.14, 1.03, -0.06));
      // book & tiny alarm clock
      g.add(at(rbox(0.24, 0.05, 0.18, 0.015, "#E8DDF8"), 0.17, 0.68, 0.06, 0, 0.2, 0));
      g.add(at(cyl(0.07, 0.07, 0.045, "#FFFFFF", { seg: 16 }), 0.17, 0.75, -0.12, Math.PI / 2));
      g.add(at(torus(0.07, 0.018, "#F4B6C8", { ts: 18 }), 0.17, 0.75, -0.1));
      break;
    }
    case "wardrobe": {
      g.add(at(rbox(1.62, 2.34, 0.64, 0.05, color), 0, 1.25, 0));
      g.add(at(rbox(1.72, 0.1, 0.72, 0.03, lighten(color, 0.2)), 0, 2.44, 0));
      for (const sx of [-0.68, 0.68]) g.add(at(rbox(0.08, 0.12, 0.56, 0.02, WOOD_DARK), sx, 0.06, 0));
      for (const sx of [-0.4, 0.4]) {
        g.add(at(rbox(0.72, 2.04, 0.05, 0.025, lighten(color, 0.18)), sx, 1.3, 0.33));
        g.add(at(rbox(0.54, 0.82, 0.02, 0.02, lighten(color, 0.3)), sx, 1.86, 0.36));
        g.add(at(rbox(0.54, 0.82, 0.02, 0.02, lighten(color, 0.3)), sx, 0.92, 0.36));
        g.add(at(sph(0.055, GOLD, { metal: 0.55, rough: 0.3 }), sx > 0 ? 0.07 : -0.07, 1.32, 0.39));
      }
      g.add(at(heartMesh(0.17, "#F4A6C0", 0.04), 0, 2.6, 0.02));
      break;
    }
    case "vanity": {
      g.add(at(rbox(1.34, 0.1, 0.56, 0.035, color), 0, 0.8, 0));
      for (const sx of [-0.6, 0.6]) for (const sz of [-0.22, 0.22]) g.add(at(cyl(0.035, 0.03, 0.78, WHITE, { seg: 8 }), sx, 0.39, sz));
      g.add(at(rbox(0.62, 0.16, 0.03, 0.015, lighten(color, 0.3)), 0, 0.7, 0.275));
      g.add(at(sph(0.03, GOLD), 0, 0.7, 0.3));
      // mirror
      g.add(at(torus(0.44, 0.055, color, { ts: 34, rs: 10 }), 0, 1.5, -0.22, -0.12));
      const mirror = at(cyl(0.4, 0.4, 0.025, GLASS, { seg: 34, rough: 0.15, metal: 0.3 }), 0, 1.5, -0.215, Math.PI / 2 - 0.12);
      g.add(mirror);
      g.add(at(box(0.05, 0.4, 0.05, color), 0, 0.95, -0.24, -0.2));
      // bulbs
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2;
        g.add(at(sph(0.045, "#FFF3C4", { emissive: "#FFE7A0", emissiveIntensity: 0.8 }), Math.cos(a) * 0.5, 1.5 + Math.sin(a) * 0.5, -0.2));
      }
      // bottles & heart box
      g.add(at(cyl(0.055, 0.06, 0.13, "#F4A6C0", { seg: 12 }), -0.38, 0.92, 0.08));
      g.add(at(cyl(0.025, 0.025, 0.07, GOLD, { seg: 8 }), -0.38, 1.02, 0.08));
      g.add(at(cyl(0.045, 0.05, 0.1, "#C7B2EC", { seg: 12 }), -0.22, 0.9, 0.14));
      g.add(at(rbox(0.24, 0.14, 0.2, 0.04, "#FFF6EC"), 0.35, 0.92, 0.08));
      g.add(at(heartMesh(0.14, "#F4A6C0", 0.04), 0.35, 0.92, 0.19));
      // stool
      g.add(at(cyl(0.25, 0.22, 0.12, light, { seg: 20 }), 0, 0.44, 0.62));
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2;
        g.add(at(cyl(0.025, 0.02, 0.4, WHITE, { seg: 6 }), Math.cos(a) * 0.16, 0.2, 0.62 + Math.sin(a) * 0.16));
      }
      break;
    }
    case "vanity_mirror": {
      g.add(at(rbox(0.7, 0.08, 0.4, 0.03, color), 0, 0.04, 0));
      g.add(at(torus(0.46, 0.06, GOLD, { ts: 34, rs: 10 }), 0, 1.15, 0));
      g.add(at(cyl(0.42, 0.42, 0.03, GLASS, { seg: 34, rough: 0.15, metal: 0.3 }), 0, 1.15, 0, Math.PI / 2));
      for (const sx of [-1, 1]) g.add(at(box(0.06, 1.1, 0.06, GOLD, { metal: 0.5 }), sx * 0.42, 0.55, 0, 0, 0, sx * 0.28));
      g.add(at(heartMesh(0.18, "#F4A6C0", 0.05), 0, 1.78, 0));
      break;
    }
    case "kitchen_counter": {
      g.add(at(rbox(1.86, 0.78, 0.66, 0.04, color), 0, 0.43, 0));
      g.add(at(rbox(1.94, 0.09, 0.74, 0.03, WHITE), 0, 0.86, 0));
      g.add(at(rbox(1.86, 0.1, 0.05, 0.02, lighten(color, 0.3)), 0, 0.86, 0.36));
      for (const sx of [-0.62, 0, 0.62]) {
        g.add(at(rbox(0.56, 0.52, 0.03, 0.015, lighten(color, 0.2)), sx, 0.4, 0.335));
        g.add(at(sph(0.032, GOLD), sx + 0.2, 0.56, 0.36));
        g.add(at(rbox(0.5, 0.1, 0.02, 0.01, lighten(color, 0.32)), sx, 0.56, 0.355));
      }
      // items on top
      g.add(at(rbox(0.5, 0.04, 0.3, 0.02, WOOD), -0.45, 0.93, 0.05, 0, 0.15, 0));
      for (const [x, z, c] of [[-0.56, 0.05, "#F26D7D"], [-0.45, 0.1, "#F4A6C0"], [-0.35, 0.03, "#F7D08A"]] as [number, number, string][]) {
        g.add(at(sph(0.07, c), x, 1.01, z));
        g.add(at(cone(0.035, 0.05, "#7DB38A", { seg: 6 }), x, 1.085, z));
      }
      g.add(at(cyl(0.2, 0.13, 0.12, "#E6D4EE", { seg: 18 }), 0.35, 0.96, 0.02));
      for (let i = 0; i < 4; i++) g.add(at(sph(0.085, ["#F7D08A", "#F4A6C0", "#FFFFFF", "#A8D8C0"][i]), 0.27 + (i % 2) * 0.15, 1.03 + Math.floor(i / 2) * 0.06, 0.02 + (i < 2 ? -0.04 : 0.06)));
      // kettle
      g.add(at(sph(0.14, light, { rough: 0.35, metal: 0.2 }), 0.75, 1.02, -0.08));
      (g.children[g.children.length - 1] as THREE.Mesh).scale.set(1, 0.9, 1);
      g.add(at(cyl(0.04, 0.055, 0.07, GOLD, { seg: 10 }), 0.75, 1.16, -0.08));
      g.add(at(cone(0.04, 0.16, light, { seg: 8 }), 0.9, 1.05, -0.08, 0, 0, -1.0));
      g.add(at(torus(0.11, 0.02, GOLD, { arc: Math.PI, ts: 14 }), 0.75, 1.12, -0.08, 0, 0.6, 0));
      break;
    }
    case "fridge": {
      g.add(at(rbox(0.94, 1.96, 0.8, 0.11, color), 0, 1.02, 0));
      g.add(at(box(0.86, 0.025, 0.02, darken(color, 0.2)), 0, 1.24, 0.405));
      // doors inset
      g.add(at(rbox(0.8, 0.68, 0.03, 0.03, lighten(color, 0.14)), 0, 1.62, 0.39));
      g.add(at(rbox(0.8, 1.0, 0.03, 0.03, lighten(color, 0.14)), 0, 0.68, 0.39));
      for (const y of [1.55, 0.72]) g.add(at(rbox(0.06, 0.34, 0.07, 0.03, GOLD, { metal: 0.4, rough: 0.4 }), 0.3, y, 0.44));
      // magnets & note
      g.add(at(heartMesh(0.13, "#F4A6C0", 0.03), -0.2, 1.78, 0.41));
      g.add(at(starMesh(0.11, "#F7D08A", 0.03), -0.02, 1.62, 0.41));
      g.add(at(rbox(0.24, 0.3, 0.015, 0.01, "#FFF9F2"), -0.18, 1.46, 0.41, 0, 0, 0.07));
      g.add(at(sph(0.032, "#E98FAE"), -0.18, 1.59, 0.425));
      g.add(at(box(0.12, 0.02, 0.008, "#D9C4CD"), -0.19, 1.49, 0.423, 0, 0, 0.07));
      g.add(at(box(0.1, 0.02, 0.008, "#D9C4CD"), -0.2, 1.43, 0.423, 0, 0, 0.07));
      // feet
      for (const sx of [-0.32, 0.32]) g.add(at(cyl(0.06, 0.05, 0.08, DARK, { seg: 10 }), sx, 0.04, 0.28));
      break;
    }
    case "dining_table": {
      g.add(at(rbox(1.75, 0.1, 1.04, 0.04, WOOD), 0, 0.8, 0));
      for (const sx of [-0.72, 0.72]) for (const sz of [-0.38, 0.38]) g.add(at(cyl(0.055, 0.045, 0.76, WOOD_DARK, { seg: 10 }), sx, 0.38, sz));
      g.add(at(box(1.3, 0.06, 0.06, WOOD_DARK), 0, 0.2, 0));
      // runner
      g.add(at(rbox(0.52, 0.02, 1.06, 0.01, color), 0, 0.86, 0));
      // plates, cups, vase with flowers
      for (const sx of [-0.5, 0.5]) {
        g.add(at(cyl(0.17, 0.13, 0.03, "#FFFFFF", { seg: 20 }), sx, 0.875, 0.16));
        g.add(at(torus(0.17, 0.02, light, { ts: 22 }), sx, 0.89, 0.16, Math.PI / 2));
        g.add(at(cyl(0.065, 0.055, 0.1, "#FFFFFF", { seg: 14 }), sx + 0.12, 0.9, -0.2));
      }
      g.add(at(cyl(0.07, 0.09, 0.24, "#E6D4EE", { seg: 14 }), 0, 0.96, 0));
      g.add(flower(0, 1.06, 0.0, "#F4A6C0", 0.2, 0.07));
      g.add(flower(0.09, 1.02, 0.05, "#FFF0D5", 0.16, 0.06));
      g.add(flower(-0.08, 1.02, -0.04, "#C7B2EC", 0.18, 0.06));
      break;
    }
    case "dining_chair": {
      for (const sx of [-0.24, 0.24]) for (const sz of [-0.22, 0.22]) g.add(at(cyl(0.035, 0.03, 0.48, WOOD_DARK, { seg: 8 }), sx, 0.24, sz));
      g.add(at(rbox(0.62, 0.11, 0.58, 0.05, color), 0, 0.52, 0));
      for (const sx of [-0.25, 0.25]) g.add(at(cyl(0.035, 0.035, 0.58, WOOD_DARK, { seg: 8 }), sx, 0.8, -0.26, -0.1));
      g.add(at(rbox(0.6, 0.32, 0.08, 0.05, color), 0, 0.92, -0.28, -0.1));
      g.add(at(rbox(0.5, 0.38, 0.05, 0.03, light), 0, 0.9, -0.225, -0.1));
      g.add(at(heartMesh(0.16, "#FFF6EC", 0.04), 0, 0.92, -0.19, -0.1));
      break;
    }
    case "stove": {
      g.add(at(rbox(0.74, 0.82, 0.64, 0.05, color), 0, 0.45, 0));
      g.add(at(rbox(0.78, 0.07, 0.68, 0.03, "#FFFFFF"), 0, 0.89, 0));
      g.add(at(rbox(0.58, 0.42, 0.03, 0.03, DARK), 0, 0.45, 0.33));
      g.add(at(rbox(0.48, 0.3, 0.02, 0.02, "#3B3040"), 0, 0.45, 0.35));
      g.add(at(box(0.46, 0.025, 0.025, "#C7B8C2"), 0, 0.62, 0.36));
      g.add(at(box(0.5, 0.04, 0.04, GOLD, { metal: 0.4, rough: 0.4 }), 0, 0.74, 0.35));
      for (const sx of [-0.22, 0, 0.22]) g.add(at(sph(0.035, GOLD), sx, 0.8, 0.34));
      // burners
      for (const sx of [-0.19, 0.19]) for (const sz of [-0.15, 0.15]) {
        g.add(at(torus(0.105, 0.02, "#4A3F52", { ts: 18 }), sx, 0.93, sz, Math.PI / 2));
        g.add(at(cyl(0.08, 0.08, 0.015, "#3A303E", { seg: 14 }), sx, 0.928, sz));
      }
      // pot with soup + lid tilted
      g.add(at(cyl(0.16, 0.15, 0.2, "#F4B6C8", { seg: 18 }), 0.19, 1.04, 0.15));
      g.add(at(cyl(0.165, 0.165, 0.025, "#FBE7C2", { seg: 18 }), 0.19, 1.13, 0.15));
      g.add(at(cyl(0.17, 0.17, 0.03, "#C7B2EC", { seg: 18 }), 0.3, 1.17, 0.13, 0, 0, -0.45));
      g.add(at(sph(0.04, GOLD), 0.36, 1.225, 0.13));
      for (const sx of [-0.19, 0.19]) g.add(at(rbox(0.07, 0.035, 0.05, 0.015, "#FFF6EC"), sx + 0.13, 1.03, -0.15));
      // steam puffs
      for (let i = 0; i < 3; i++) g.add(at(sph(0.045 + i * 0.012, "#FFFFFF", { transparent: true, opacity: 0.55 - i * 0.12, basic: true }), 0.13 + i * 0.05, 1.3 + i * 0.16, 0.15));
      break;
    }
    case "sink": {
      g.add(at(rbox(0.94, 0.74, 0.56, 0.05, color), 0, 0.4, 0));
      g.add(at(rbox(0.78, 0.46, 0.03, 0.02, lighten(color, 0.2)), 0, 0.4, 0.285));
      g.add(at(box(0.56, 0.03, 0.02, WOOD_DARK), 0, 0.56, 0.3));
      g.add(at(sph(0.032, GOLD), 0, 0.56, 0.32));
      g.add(at(rbox(1.0, 0.1, 0.62, 0.04, WHITE), 0, 0.81, 0));
      // basin
      g.add(at(rbox(0.74, 0.06, 0.4, 0.05, "#EAF4F8"), 0, 0.855, 0.02));
      g.add(at(rbox(0.62, 0.03, 0.28, 0.03, "#BFE3F2", { rough: 0.15, transparent: true, opacity: 0.9 }), 0, 0.875, 0.02));
      // faucet
      g.add(at(cyl(0.035, 0.045, 0.24, "#E6E6F0", { metal: 0.6, rough: 0.3, seg: 12 }), 0, 0.97, -0.2));
      g.add(at(torus(0.14, 0.035, "#E6E6F0", { metal: 0.6, rough: 0.3, arc: Math.PI, ts: 16, rs: 8 }), 0, 1.09, -0.06, 0, Math.PI / 2, 0));
      g.add(at(cyl(0.035, 0.03, 0.1, "#E6E6F0", { metal: 0.6, rough: 0.3, seg: 10 }), 0, 1.05, 0.08));
      g.add(at(box(0.16, 0.03, 0.04, "#E6E6F0"), 0.11, 0.95, -0.2));
      // soap & cup & folded towel
      g.add(at(cyl(0.045, 0.04, 0.1, "#F8DCE8", { seg: 10 }), -0.36, 0.92, -0.14));
      g.add(at(rbox(0.14, 0.06, 0.1, 0.025, "#DDF0DE"), -0.3, 0.9, 0.1));
      g.add(at(rbox(0.26, 0.06, 0.16, 0.025, light), 0.33, 0.895, 0.08));
      break;
    }
    case "bathtub": {
      // golden feet
      for (const sx of [-0.72, 0.72]) for (const sz of [-0.34, 0.34]) g.add(at(sph(0.08, GOLD, { metal: 0.55, rough: 0.3 }), sx, 0.06, sz));
      g.add(at(rbox(2.0, 0.7, 0.98, 0.3, WHITE), 0, 0.44, 0));
      g.add(at(rbox(1.74, 0.1, 0.74, 0.12, "#BFE3F2", { rough: 0.15, transparent: true, opacity: 0.9 }), 0, 0.76, 0));
      g.add(at(torus(0.46, 0.035, lighten(color, 0.3), { ts: 28 }), 0, 0.8, 0, Math.PI / 2));
      (g.children[g.children.length - 1] as THREE.Mesh).scale.set(1.85, 1, 0.9);
      // foam bubbles
      const bubbles: [number, number, number, number][] = [
        [-0.62, 0.84, 0.2, 0.15], [-0.45, 0.87, -0.14, 0.13], [-0.2, 0.86, 0.22, 0.12], [-0.3, 0.9, 0.02, 0.16],
        [0.5, 0.85, 0.18, 0.14], [0.66, 0.86, -0.12, 0.12], [0.36, 0.88, -0.2, 0.11], [0.02, 0.82, -0.12, 0.1],
      ];
      for (const [x, y, z, r] of bubbles) g.add(at(sph(r, "#FFFFFF", { rough: 0.4 }), x, y, z));
      for (const [x, y, z, r] of bubbles.slice(0, 4)) g.add(at(sph(r * 0.55, "#FBE3EC", { transparent: true, opacity: 0.8 }), x + 0.1, y + r + 0.03, z + 0.04));
      // rubber duck
      const duck = new THREE.Group();
      duck.position.set(0.28, 0.86, 0.16);
      duck.add(at(sph(0.1, "#FFD95E"), 0, 0.06, 0));
      duck.add(at(sph(0.068, "#FFD95E"), 0, 0.17, 0.04));
      duck.add(at(cone(0.032, 0.075, "#F58A4B", { seg: 8 }), 0, 0.16, 0.13, Math.PI / 2));
      duck.add(at(sph(0.016, DARK), 0.036, 0.19, 0.088));
      duck.add(at(sph(0.016, DARK), -0.036, 0.19, 0.088));
      duck.rotation.y = -0.5;
      g.add(duck);
      // faucet
      g.add(at(cyl(0.04, 0.05, 0.28, GOLD, { metal: 0.6, rough: 0.3, seg: 12 }), 0, 0.5, -0.5));
      g.add(at(torus(0.14, 0.04, GOLD, { metal: 0.6, rough: 0.3, arc: Math.PI, ts: 16 }), 0, 0.64, -0.5, 0, 0, 0));
      break;
    }
    case "toilet": {
      g.add(at(rbox(0.42, 0.42, 0.56, 0.14, WHITE), 0, 0.24, 0.06));
      g.add(at(rbox(0.46, 0.06, 0.6, 0.1, lighten(color, 0.3)), 0, 0.47, 0.06));
      g.add(at(torus(0.21, 0.05, lighten(color, 0.25), { ts: 24 }), 0, 0.5, 0.08, Math.PI / 2));
      (g.children[g.children.length - 1] as THREE.Mesh).scale.set(1, 1, 1.25);
      g.add(at(cyl(0.15, 0.15, 0.02, "#EAF4F8", { seg: 20 }), 0, 0.48, 0.1));
      // lid leaning back
      g.add(at(rbox(0.46, 0.44, 0.06, 0.09, WHITE), 0, 0.78, -0.27, -0.12));
      // tank
      g.add(at(rbox(0.56, 0.62, 0.24, 0.07, WHITE), 0, 0.72, -0.38));
      g.add(at(rbox(0.6, 0.08, 0.28, 0.04, lighten(color, 0.3)), 0, 1.05, -0.38));
      g.add(at(cyl(0.04, 0.04, 0.03, GOLD, { metal: 0.6, seg: 12 }), 0.14, 1.1, -0.38));
      g.add(at(heartMesh(0.14, "#F4A6C0", 0.035), 0, 0.74, -0.255));
      break;
    }
    case "mirror": {
      const stand = new THREE.Group();
      stand.position.set(0, 0, 0);
      const outer = heartMesh(0.95, color, 0.12);
      outer.position.set(0, 1.15, 0);
      stand.add(outer);
      const inner = heartMesh(0.72, "#CFE8F5", 0.1, { rough: 0.12, metal: 0.35 });
      inner.position.set(0, 1.145, 0.055);
      stand.add(inner);
      stand.add(at(torus(0.2, 0.03, GOLD, { ts: 18 }), 0.22, 1.38, 0.11, 0, 0, -0.5));
      for (const sx of [-0.3, 0.3]) stand.add(at(cyl(0.04, 0.05, 0.52, WOOD, { seg: 8 }), sx, 0.26, 0.02));
      stand.add(at(rbox(0.86, 0.08, 0.36, 0.03, WOOD), 0, 0.04, 0.02));
      g.add(stand);
      break;
    }
    case "towel_rack": {
      for (const sx of [-0.5, 0.5]) {
        g.add(at(cyl(0.045, 0.05, 1.3, WOOD, { seg: 10 }), sx, 0.65, 0));
        g.add(at(rbox(0.3, 0.06, 0.3, 0.025, WOOD_DARK), sx, 0.03, 0));
        g.add(at(cyl(0.045, 0.045, 0.1, GOLD, { seg: 10 }), sx, 1.33, 0));
      }
      g.add(at(cyl(0.035, 0.035, 1.12, GOLD, { metal: 0.4, rough: 0.4, seg: 10 }), 0, 1.18, 0, 0, 0, Math.PI / 2));
      g.add(at(rbox(0.44, 0.66, 0.09, 0.045, color), -0.24, 0.87, 0.02));
      g.add(at(rbox(0.44, 0.05, 0.1, 0.02, light), -0.24, 0.6, 0.02));
      g.add(at(rbox(0.4, 0.56, 0.09, 0.045, "#FFF0D5"), 0.26, 0.92, 0.02));
      g.add(at(rbox(0.4, 0.05, 0.1, 0.02, "#F4D9B0"), 0.26, 0.69, 0.02));
      g.add(at(heartMesh(0.13, "#F4A6C0", 0.035), -0.24, 0.98, 0.07));
      g.add(at(heartMesh(0.11, "#E98FAE", 0.035), 0.26, 1.0, 0.07));
      break;
    }
    case "bench": {
      const c = color || "#FFFFFF";
      const cushion = /^#f/i.test(c) && color !== "#FFFFFF" ? c : "#F6B8CB";
      // seat slats
      for (let i = 0; i < 3; i++) g.add(at(rbox(1.9, 0.06, 0.17, 0.03, c), 0, 0.56, -0.16 + i * 0.18));
      g.add(at(rbox(1.5, 0.11, 0.46, 0.05, cushion), 0, 0.64, 0.04));
      for (const sx of [-0.55, 0.55]) g.add(at(rbox(0.34, 0.44, 0.22, 0.09, lighten(cushion, 0.25)), sx, 0.86, -0.14, -0.22));
      // back slats
      for (let i = 0; i < 3; i++) g.add(at(rbox(1.86, 0.15, 0.055, 0.025, c), 0, 0.92 + i * 0.2, -0.28, -0.1));
      for (const sx of [-0.86, 0.86]) {
        g.add(at(box(0.09, 1.2, 0.09, c), sx, 0.6, -0.27));
        g.add(at(box(0.09, 0.56, 0.09, c), sx, 0.28, 0.24));
        g.add(at(rbox(0.12, 0.07, 0.7, 0.03, c), sx, 0.82, 0.0));
      }
      g.add(at(heartMesh(0.28, "#F4A6C0", 0.075), 0.5, 0.8, 0.2, -0.5, 0.45, 0.15));
      g.add(at(heartMesh(0.2, "#FFF6EC", 0.06), -0.52, 0.76, 0.22, -0.5, -0.45, -0.1));
      break;
    }
    case "fountain": {
      const stone = "#F5F0FA";
      const water = "#BFE3F2";
      g.add(at(cyl(1.25, 1.38, 0.3, darken(stone, 0.08), { seg: 28 }), 0, 0.15, 0));
      g.add(at(torus(1.25, 0.095, stone, { ts: 34 }), 0, 0.32, 0, Math.PI / 2));
      g.add(at(cyl(1.14, 1.14, 0.05, water, { rough: 0.15, metal: 0.1, transparent: true, opacity: 0.86, seg: 30 }), 0, 0.31, 0));
      g.add(at(cyl(0.2, 0.28, 1.05, stone, { seg: 16 }), 0, 0.86, 0));
      g.add(at(torus(0.24, 0.05, lighten(color, 0.2), { ts: 22 }), 0, 0.55, 0, Math.PI / 2));
      g.add(at(cyl(0.62, 0.32, 0.2, stone, { seg: 24 }), 0, 1.44, 0));
      g.add(at(cyl(0.5, 0.5, 0.035, water, { rough: 0.15, transparent: true, opacity: 0.86, seg: 24 }), 0, 1.555, 0));
      g.add(at(cyl(0.08, 0.13, 0.4, stone, { seg: 12 }), 0, 1.76, 0));
      g.add(at(torus(0.3, 0.06, lighten(color, 0.2), { ts: 20 }), 0, 1.98, 0, 0.25));
      g.add(at(heartMesh(0.42, color, 0.14), 0, 2.26, 0, 0, 0, 0));
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        g.add(at(sph(0.055, "#FFFFFF", { transparent: true, opacity: 0.85, basic: true }), Math.cos(a) * 0.38, 1.68 + Math.sin(i * 1.9) * 0.14, Math.sin(a) * 0.38));
        g.add(at(sph(0.05, "#E4F5FB", { transparent: true, opacity: 0.9, basic: true }), Math.cos(a + 0.3) * 0.85, 0.44 + Math.sin(i * 2.3) * 0.1, Math.sin(a + 0.3) * 0.85));
      }
      // lily pads & flowers
      for (const [x, z] of [[0.72, 0.4], [-0.55, 0.72]] as [number, number][]) {
        g.add(at(cyl(0.17, 0.17, 0.02, "#9ED2AC", { seg: 12 }), x, 0.345, z));
        g.add(flower(x, 0.34, z, "#F8DCE8", 0.07, 0.045));
      }
      break;
    }
    case "tree": {
      g.add(at(cyl(0.3, 0.52, 2.5, "#A9826A", { seg: 12 }), 0, 1.25, 0));
      g.add(at(cyl(0.14, 0.22, 1.1, "#A9826A", { seg: 10 }), -0.5, 2.1, 0.05, 0, 0, 0.75));
      g.add(at(cyl(0.12, 0.2, 1.0, "#A9826A", { seg: 10 }), 0.5, 2.15, -0.05, 0, 0, -0.7));
      g.add(at(cyl(0.1, 0.16, 0.8, "#A9826A", { seg: 10 }), 0.05, 2.3, -0.35, -0.6, 0, 0));
      // roots
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + 0.4;
        g.add(at(sph(0.26, "#A9826A"), Math.cos(a) * 0.42, 0.1, Math.sin(a) * 0.42));
      }
      const blobs: [number, number, number, number, string][] = [
        [0, 3.55, 0, 1.32, color],
        [-1.0, 3.2, 0.15, 1.0, lighten(color, 0.22)],
        [1.0, 3.25, -0.1, 1.02, darken(color, 0.08)],
        [0.1, 4.45, 0.05, 0.95, light],
        [-0.42, 3.0, 0.78, 0.82, lighten(color, 0.12)],
        [0.48, 3.45, -0.72, 0.86, lighten(color, 0.05)],
        [-0.3, 4.0, -0.62, 0.78, dark],
        [0.72, 4.08, 0.52, 0.76, light],
        [-1.15, 3.8, -0.35, 0.66, color],
      ];
      for (const [x, y, z, r, c] of blobs) g.add(at(sph(r, c, { rough: 0.95, ws: 14, hs: 10 }), x, y, z));
      // hearts & sparkles in canopy + petals on ground
      for (let i = 0; i < 14; i++) {
        const a = i * 2.2;
        const rr = 0.5 + (i % 4) * 0.32;
        g.add(at(heartMesh(0.17, i % 3 === 0 ? "#FFFFFF" : "#FFE3EE", 0.05), Math.cos(a) * rr, 2.5 + ((i * 7) % 5) * 0.42, Math.sin(a) * rr, 0, a, 0.2));
      }
      for (let i = 0; i < 10; i++) {
        const a = i * 1.9;
        const rr = 1.2 + (i % 3) * 0.42;
        g.add(at(sph(0.07, "#F9CAD8", { transparent: true, opacity: 0.9 }), Math.cos(a) * rr, 0.05, Math.sin(a) * rr));
      }
      // tiny swing lantern
      g.add(at(cyl(0.012, 0.012, 0.42, "#EBCB7B", { seg: 5 }), -1.02, 2.62, 0.2));
      g.add(at(rbox(0.16, 0.2, 0.16, 0.05, "#FFF0D5", { emissive: "#FFE2A8", emissiveIntensity: 0.55 }), -1.02, 2.34, 0.2));
      break;
    }
    case "flower_bed": {
      g.add(at(rbox(1.42, 0.32, 0.82, 0.05, WOOD), 0, 0.16, 0));
      g.add(at(rbox(1.5, 0.07, 0.9, 0.03, WOOD_DARK), 0, 0.34, 0));
      g.add(at(rbox(1.28, 0.05, 0.68, 0.02, "#8A6A58"), 0, 0.36, 0));
      const petalColors = [color, lighten(color, 0.35), "#FFFFFF", "#F7D08A", "#C7B2EC", "#F4A6C0", "#F5A9A0"];
      const spots: [number, number][] = [[-0.45, -0.16], [-0.15, 0.14], [0.14, -0.1], [0.44, 0.15], [0.0, -0.02], [0.46, -0.16]];
      spots.forEach(([x, z], i) => {
        g.add(flower(x, 0.36, z, petalColors[i % petalColors.length], 0.3 + (i % 3) * 0.08, 0.08));
        g.add(leafBlob(x + 0.11, 0.44, z + 0.03, 0.16, 0.13, i % 2 ? "#8FC7A4" : "#A8D8B9"));
      });
      // butterfly
      const bf = new THREE.Group();
      bf.position.set(0.3, 0.92, -0.2);
      bf.rotation.set(0.3, 0.5, 0.2);
      bf.add(at(sph(0.036, "#6B5B8E"), 0, 0, 0));
      for (const s of [-1, 1]) {
        const w = at(sph(0.09, "#F8DCE8"), s * 0.085, 0.03, 0, 0, 0, s * 0.55);
        w.scale.set(1.05, 0.75, 0.14);
        bf.add(w);
      }
      g.add(bf);
      break;
    }
    case "mailbox": {
      g.add(at(cyl(0.08, 0.11, 1.1, WOOD, { seg: 12 }), 0, 0.55, 0));
      g.add(at(cyl(0.2, 0.24, 0.06, WOOD_DARK, { seg: 14 }), 0, 0.03, 0));
      g.add(at(rbox(0.68, 0.46, 0.48, 0.17, color), 0, 1.3, 0));
      const lid = at(cyl(0.235, 0.235, 0.66, color, { seg: 22 }), 0, 1.53, 0, 0, 0, Math.PI / 2);
      lid.scale.set(1, 1, 0.6);
      g.add(lid);
      g.add(at(box(0.38, 0.05, 0.022, "#7C5A66"), 0, 1.34, 0.243));
      g.add(at(heartMesh(0.22, "#FFFFFF", 0.055), 0, 1.15, 0.245));
      g.add(at(box(0.04, 0.36, 0.04, "#FFF0D5"), 0.38, 1.66, 0.0));
      g.add(at(heartMesh(0.16, "#E85D7C", 0.05), 0.46, 1.76, 0.0));
      // letters peeking out
      g.add(at(rbox(0.3, 0.16, 0.02, 0.01, "#FFF6EC"), -0.05, 1.35, 0.255, 0, 0, -0.12));
      break;
    }
    case "swing": {
      for (const sx of [-1.15, 1.15]) {
        for (const sz of [-0.55, 0.55]) g.add(at(cyl(0.065, 0.08, 2.6, WOOD, { seg: 8 }), sx, 1.28, sz * 0.55, sz > 0 ? 0.38 : -0.38, 0, 0));
        g.add(at(rbox(0.14, 0.09, 1.2, 0.03, WOOD_DARK), sx, 0.045, 0));
        g.add(at(rbox(0.12, 0.09, 0.9, 0.03, WOOD_DARK), sx, 1.44, 0));
      }
      g.add(at(cyl(0.075, 0.075, 2.7, lighten(color, 0.15), { seg: 10 }), 0, 2.62, 0, 0, 0, Math.PI / 2));
      for (const sx of [-0.55, 0.55]) {
        g.add(at(cyl(0.02, 0.02, 1.65, "#E6D4C2", { seg: 6 }), sx, 1.66, 0));
        g.add(at(torus(0.045, 0.016, GOLD, { ts: 10 }), sx, 2.5, 0));
      }
      g.add(at(rbox(1.36, 0.08, 0.52, 0.035, color), 0, 0.84, 0));
      g.add(at(rbox(1.36, 0.52, 0.07, 0.035, color), 0, 1.12, -0.25, -0.15));
      for (const sx of [-0.42, 0.42]) {
        g.add(at(rbox(0.4, 0.07, 0.46, 0.03, "#FFF6EC"), sx, 0.9, 0.02));
        g.add(at(heartMesh(0.22, sx < 0 ? "#F4A6C0" : "#C7B2EC", 0.07), sx, 1.08, -0.14, -0.2));
      }
      // climbing flowers & vines
      for (let i = 0; i < 9; i++) {
        const sx = i % 2 === 0 ? -1.15 : 1.15;
        const z = -0.5 + (i % 5) * 0.25;
        g.add(at(sph(0.1, "#9ED2AC"), sx + (i % 3) * 0.04, 0.4 + (i % 5) * 0.42, z));
        g.add(at(sph(0.07, ["#F8DCE8", "#FFF6EC", "#F4A6C0"][i % 3]), sx + 0.09, 0.5 + (i % 5) * 0.42, z + 0.05));
      }
      for (let i = 0; i < 6; i++) g.add(at(sph(0.075, i % 2 ? "#F8DCE8" : "#FFF0D5"), -1.0 + i * 0.4, 2.46 - Math.sin((i / 5) * Math.PI) * 0.1, 0.12));
      break;
    }
    case "gazebo": {
      const R = 1.75;
      g.add(at(cyl(2.15, 2.25, 0.16, lighten(color, 0.35), { seg: 6 }), 0, 0.08, 0));
      g.add(at(cyl(1.95, 1.95, 0.04, "#FFF8F2", { seg: 6 }), 0, 0.175, 0));
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
        const x = Math.cos(a) * R;
        const z = Math.sin(a) * R;
        g.add(at(cyl(0.075, 0.09, 2.35, "#FFF8F2", { seg: 10 }), x, 1.35, z));
        g.add(at(rbox(0.24, 0.16, 0.24, 0.04, color), x, 0.28, z));
        g.add(at(rbox(0.24, 0.14, 0.24, 0.04, color), x, 2.5, z));
        // garland
        g.add(at(sph(0.11, ["#F8DCE8", "#FFF0D5", "#C7B2EC", "#A8D8C0"][i % 4]), x * 0.97, 2.2, z * 0.97));
      }
      for (let i = 0; i < 6; i++) {
        const a0 = (i / 6) * Math.PI * 2 + Math.PI / 6;
        const a1 = ((i + 1) / 6) * Math.PI * 2 + Math.PI / 6;
        const mx = (Math.cos(a0) + Math.cos(a1)) * 0.5 * R;
        const mz = (Math.sin(a0) + Math.sin(a1)) * 0.5 * R;
        const len = Math.hypot(Math.cos(a0) - Math.cos(a1), Math.sin(a0) - Math.sin(a1)) * R;
        const beam = at(box(len, 0.12, 0.1, "#FFF8F2"), mx, 2.4, mz, 0, -Math.atan2(Math.sin(a1) - Math.sin(a0), Math.cos(a1) - Math.cos(a0)), 0);
        g.add(beam);
        // scalloped valance
        g.add(at(cyl(len * 0.17, len * 0.17, 0.05, light, { seg: 10 }), mx * 0.86, 2.26, mz * 0.86, Math.PI / 2, 0, 0));
      }
      // roof
      const roof = at(cone(2.45, 1.3, color, { seg: 12 }), 0, 3.2, 0);
      g.add(roof);
      g.add(at(cone(2.48, 0.22, lighten(color, 0.4), { seg: 12 }), 0, 2.68, 0));
      g.add(at(torus(2.44, 0.05, "#FFF8F2", { ts: 30 }), 0, 2.6, 0, Math.PI / 2));
      g.add(at(cyl(0.05, 0.05, 0.4, "#FFF8F2", { seg: 8 }), 0, 3.95, 0));
      g.add(at(heartMesh(0.42, "#F4A6C0", 0.12), 0, 4.3, 0));
      // fairy lights
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        g.add(at(sph(0.045, "#FFF3C4", { emissive: "#FFE7A0", emissiveIntensity: 0.9, basic: true }), Math.cos(a) * 2.35, 2.56, Math.sin(a) * 2.35));
      }
      break;
    }
    case "bird_bath": {
      const stone = "#F5F0FA";
      g.add(at(cyl(0.34, 0.42, 0.1, darken(stone, 0.08), { seg: 18 }), 0, 0.05, 0));
      g.add(at(cyl(0.12, 0.17, 0.75, stone, { seg: 14 }), 0, 0.47, 0));
      g.add(at(torus(0.14, 0.035, lighten(color, 0.2), { ts: 18 }), 0, 0.8, 0, Math.PI / 2));
      g.add(at(cyl(0.56, 0.2, 0.2, stone, { seg: 24 }), 0, 0.94, 0));
      g.add(at(torus(0.55, 0.055, lighten(color, 0.2), { ts: 28 }), 0, 1.04, 0, Math.PI / 2));
      g.add(at(cyl(0.48, 0.48, 0.035, "#BFE3F2", { rough: 0.15, transparent: true, opacity: 0.88, seg: 24 }), 0, 1.03, 0));
      // little bird
      const bird = new THREE.Group();
      bird.position.set(0.48, 1.09, 0.04);
      bird.rotation.y = -0.6;
      bird.add(at(sph(0.1, "#BFD9F5"), 0, 0.09, 0));
      (bird.children[0] as THREE.Mesh).scale.set(1, 1.1, 0.95);
      bird.add(at(sph(0.07, "#CFE3FA"), 0, 0.21, 0.03));
      bird.add(at(cone(0.028, 0.075, "#F5B05E", { seg: 8 }), 0, 0.2, 0.115, Math.PI / 2));
      bird.add(at(sph(0.015, DARK), 0.04, 0.235, 0.075));
      bird.add(at(sph(0.015, DARK), -0.04, 0.235, 0.075));
      bird.add(at(cone(0.05, 0.18, "#A9C8EC", { seg: 8 }), 0, 0.11, -0.14, -1.9));
      for (const s of [-1, 1]) {
        const wing = at(sph(0.085, "#A9C8EC"), s * 0.095, 0.1, -0.02, 0, 0, s * 0.4);
        wing.scale.set(0.45, 0.9, 1.15);
        bird.add(wing);
      }
      g.add(bird);
      // splashes
      for (let i = 0; i < 4; i++) g.add(at(sph(0.035, "#FFFFFF", { basic: true, transparent: true, opacity: 0.85 }), -0.25 + i * 0.16, 1.1 + (i % 2) * 0.08, -0.2 + (i % 2) * 0.3));
      break;
    }
    case "lantern": {
      g.add(at(cyl(0.2, 0.26, 0.08, "#6B5B77", { seg: 14 }), 0, 0.04, 0));
      g.add(at(cyl(0.045, 0.06, 1.35, "#6B5B77", { seg: 10 }), 0, 0.74, 0));
      g.add(at(torus(0.1, 0.03, GOLD, { metal: 0.5, rough: 0.35, ts: 16 }), 0, 1.4, 0, Math.PI / 2));
      // lantern housing
      g.add(at(rbox(0.42, 0.08, 0.42, 0.025, "#5A4A64"), 0, 1.56, 0));
      const glass = at(rbox(0.32, 0.42, 0.32, 0.03, color, { emissive: "#FFDFA0", emissiveIntensity: 0.65, transparent: true, opacity: 0.92 }), 0, 1.82, 0);
      g.add(glass);
      for (const sx of [-1, 1]) for (const sz of [-0.16, 0.16]) {
        if (sx === 1 && sz === 0) continue;
      }
      for (const [sx, sz] of [[-0.17, -0.17], [-0.17, 0.17], [0.17, -0.17], [0.17, 0.17]] as [number, number][]) {
        g.add(at(box(0.035, 0.46, 0.035, "#5A4A64"), sx, 1.82, sz));
      }
      g.add(at(cyl(0.26, 0.34, 0.16, "#5A4A64", { seg: 4 }), 0, 2.11, 0, 0, Math.PI / 4));
      g.add(at(heartMesh(0.2, "#F4A6C0", 0.06), 0, 2.3, 0));
      for (const sx of [-1, 1]) g.add(at(sph(0.035, GOLD, { metal: 0.5 }), sx * 0.22, 1.3, 0));
      // little glow on ground
      const glow = new THREE.Mesh(new THREE.CircleGeometry(1.0, 20), mat("#FFECC0", { transparent: true, opacity: 0.15, basic: true, depthWrite: false }));
      glow.rotation.x = -Math.PI / 2;
      glow.position.y = 0.09;
      g.add(glow);
      break;
    }
    case "hammock": {
      for (const sx of [-1.35, 1.35]) {
        g.add(at(cyl(0.075, 0.09, 1.75, WOOD, { seg: 10 }), sx, 0.85, 0, 0, 0, sx * 0.16));
        g.add(at(rbox(0.55, 0.09, 0.55, 0.03, WOOD_DARK), sx * 1.08, 0.045, 0));
        g.add(at(sph(0.08, color), sx * 0.94, 1.62, 0));
      }
      // hammock body as a curved ribbon of soft sections
      const N = 11;
      for (let i = 0; i < N; i++) {
        const t = i / (N - 1);
        const x = -1.18 + t * 2.36;
        const sag = Math.sin(t * Math.PI);
        const y = 1.38 - sag * 0.72;
        const tilt = (t - 0.5) * 0.85;
        const seg = at(rbox(0.32, 0.07, 0.92, 0.03, i % 2 ? color : lighten(color, 0.14)), x, y, 0, 0, 0, tilt);
        g.add(seg);
        // side rails
        for (const sz of [-0.44, 0.44]) g.add(at(capsule(0.035, 0.2, lighten(color, 0.3)), x, y + 0.03, sz * (0.82 + sag * 0.18)));
      }
      // ropes
      for (const sx of [-1, 1]) {
        g.add(at(cyl(0.02, 0.02, 0.5, "#E6D4C2", { seg: 6 }), sx * 1.15, 1.42, 0, 0, 0, sx * 0.9));
        g.add(at(cyl(0.02, 0.02, 0.44, "#E6D4C2", { seg: 6 }), sx * 1.17, 1.38, 0.3, 0.65, 0, sx * 0.95));
        g.add(at(cyl(0.02, 0.02, 0.44, "#E6D4C2", { seg: 6 }), sx * 1.17, 1.38, -0.3, -0.65, 0, sx * 0.95));
      }
      // pillows
      g.add(at(rbox(0.48, 0.15, 0.62, 0.07, "#FFF6EC"), -0.72, 1.02, 0, 0, 0, -0.42));
      g.add(at(heartMesh(0.26, "#F4A6C0", 0.07), 0.52, 0.86, 0.2, -1.1, 0.25, 0.2));
      break;
    }
    case "picnic_table": {
      g.add(at(rbox(1.7, 0.09, 0.88, 0.035, WOOD), 0, 0.74, 0));
      for (const sz of [-0.66, 0.66]) g.add(at(rbox(1.7, 0.075, 0.3, 0.03, WOOD), 0, 0.43, sz));
      for (const sx of [-0.62, 0.62]) {
        g.add(at(box(0.09, 0.9, 0.09, WOOD_DARK), sx, 0.36, 0.34, -0.62, 0, 0));
        g.add(at(box(0.09, 0.9, 0.09, WOOD_DARK), sx, 0.36, -0.34, 0.62, 0, 0));
        g.add(at(rbox(0.1, 0.06, 1.6, 0.025, WOOD_DARK), sx, 0.36, 0));
      }
      // checkered cloth
      g.add(at(rbox(1.0, 0.02, 0.9, 0.012, "#FFFFFF"), 0, 0.8, 0));
      for (let i = 0; i < 4; i++) g.add(at(box(0.08, 0.022, 0.9, color), -0.36 + i * 0.24, 0.8, 0));
      for (let i = 0; i < 3; i++) g.add(at(box(1.0, 0.023, 0.08, color), 0, 0.8, -0.28 + i * 0.28));
      // basket
      g.add(at(cyl(0.24, 0.19, 0.22, "#D9B48C", { seg: 16 }), -0.5, 0.92, 0.05));
      g.add(at(torus(0.24, 0.03, "#B98E6A", { ts: 20 }), -0.5, 1.03, 0.05, Math.PI / 2));
      g.add(at(torus(0.2, 0.028, "#B98E6A", { arc: Math.PI, ts: 16 }), -0.5, 1.03, 0.05));
      g.add(at(rbox(0.3, 0.03, 0.22, 0.015, "#F8DCE8"), -0.48, 1.05, 0.06, 0, 0.2, 0.1));
      // plate with strawberries, cups, vase
      g.add(at(cyl(0.16, 0.12, 0.025, "#FFFFFF", { seg: 18 }), 0.15, 0.82, 0.1));
      for (const [dx, dz] of [[-0.05, 0.02], [0.05, 0.03], [0, -0.05]] as [number, number][]) g.add(at(sph(0.06, "#F26D7D"), 0.15 + dx, 0.89, 0.1 + dz));
      for (const x of [0.45, 0.62]) g.add(at(cyl(0.055, 0.045, 0.11, "#FFF6EC", { seg: 12 }), x, 0.86, 0.22));
      g.add(at(cyl(0.06, 0.075, 0.2, "#E6D4EE", { seg: 12 }), 0.3, 0.91, -0.2));
      g.add(flower(0.3, 0.99, -0.2, "#F4A6C0", 0.16, 0.06));
      break;
    }
    default: {
      g.add(at(rbox(1, 1, 1, 0.1, color), 0, 0.5, 0));
    }
  }
  return g;
}

/** Small pastel sunset gradient used for the TV screen. */
function screenGradient(): THREE.Texture {
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 72;
  const ctx = canvas.getContext("2d")!;
  const grad = ctx.createLinearGradient(0, 0, 0, 72);
  grad.addColorStop(0, "#F8DCE8");
  grad.addColorStop(0.55, "#E8DDF8");
  grad.addColorStop(1, "#FFF0D5");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 72);
  ctx.fillStyle = "rgba(255,255,255,0.7)";
  ctx.beginPath();
  ctx.arc(96, 20, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.35)";
  ctx.beginPath();
  ctx.arc(34, 50, 24, 0, Math.PI * 2);
  ctx.arc(64, 54, 18, 0, Math.PI * 2);
  ctx.fill();
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
