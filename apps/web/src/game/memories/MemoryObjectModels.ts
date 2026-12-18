import * as THREE from "three";
import type { MemoryObjectType } from "@little-us/types";
import { at, box, cone, cyl, heartMesh, lighten, rbox, sph, torus } from "../utils";
import { makeFramedPhoto } from "../gifts/GiftModels";

export function createMemoryObjectModel(type: MemoryObjectType, opts: { photoTexture?: THREE.Texture | null; emoji?: string } = {}): THREE.Group {
  const g = new THREE.Group();
  g.name = `memory-object-${type}`;
  switch (type) {
    case "tree": {
      g.add(at(cyl(0.15, 0.26, 1.5, "#A9826A", { seg: 12 }), 0, 0.75, 0));
      g.add(at(cyl(0.07, 0.1, 0.6, "#A9826A", { seg: 10 }), -0.28, 1.35, 0, 0, 0, 0.7));
      g.add(at(cyl(0.06, 0.09, 0.5, "#A9826A", { seg: 10 }), 0.26, 1.4, 0.05, 0, 0, -0.65));
      const blobs: [number, number, number, number, string][] = [
        [0, 2.2, 0, 0.85, "#F6B8CB"],
        [-0.62, 1.95, 0.1, 0.62, "#F9CAD8"],
        [0.62, 2.0, -0.08, 0.64, "#F3A9C0"],
        [0.05, 2.75, 0.05, 0.6, "#FBD5E0"],
        [-0.2, 1.85, 0.45, 0.5, "#F4AFC6"],
        [0.28, 2.1, -0.45, 0.52, "#F7BFD0"],
      ];
      for (const [x, y, z, r, c] of blobs) g.add(at(sph(r, c, { rough: 0.9 }), x, y, z));
      for (let i = 0; i < 9; i++) {
        const a = i * 2.1;
        const heart = at(heartMesh(0.14, "#FFFFFF", 0.045), Math.cos(a) * 0.72, 1.7 + Math.sin(i * 1.3) * 0.55, Math.sin(a) * 0.72, 0, a, 0.2);
        g.add(heart);
      }
      break;
    }
    case "fountain": {
      const stone = "#F3EDF7";
      g.add(at(cyl(0.95, 1.05, 0.28, stone, { seg: 24 }), 0, 0.14, 0));
      g.add(at(torus(0.95, 0.08, "#E3D6EE", { ts: 30 }), 0, 0.3, 0, Math.PI / 2));
      g.add(at(cyl(0.86, 0.86, 0.04, "#BFE3F2", { rough: 0.15, metal: 0.1, transparent: true, opacity: 0.85, seg: 26 }), 0, 0.29, 0));
      g.add(at(cyl(0.14, 0.2, 0.85, stone, { seg: 14 }), 0, 0.72, 0));
      g.add(at(cyl(0.48, 0.24, 0.16, stone, { seg: 22 }), 0, 1.16, 0));
      g.add(at(cyl(0.4, 0.4, 0.03, "#BFE3F2", { rough: 0.15, transparent: true, opacity: 0.85, seg: 22 }), 0, 1.245, 0));
      g.add(at(cyl(0.06, 0.09, 0.32, stone, { seg: 10 }), 0, 1.42, 0));
      g.add(at(sph(0.13, "#F8B8CE"), 0, 1.62, 0));
      // water sparkles
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        g.add(at(sph(0.045, "#FFFFFF", { transparent: true, opacity: 0.8, basic: true }), Math.cos(a) * 0.3, 1.3 + Math.sin(i * 1.7) * 0.12, Math.sin(a) * 0.3));
        g.add(at(sph(0.04, "#DDF2FA", { transparent: true, opacity: 0.85, basic: true }), Math.cos(a) * 0.66, 0.4 + Math.sin(i * 2.2) * 0.1, Math.sin(a) * 0.66));
      }
      break;
    }
    case "flower": {
      g.add(at(cyl(0.035, 0.05, 0.55, "#8CC79E", { seg: 10 }), 0, 0.28, 0));
      for (const s of [-1, 1]) {
        const leaf = at(sph(0.15, "#9ED2AC"), s * 0.16, 0.25, 0, 0, 0, s * 0.6);
        leaf.scale.set(1.2, 0.3, 0.6);
        g.add(leaf);
      }
      const h = at(sph(0.09, "#8CC79E", { ws: 10, hs: 8 }), 0, 0.55, 0);
      g.add(h);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        g.add(at(sph(0.15, "#F7A8C4", { rough: 0.8 }), Math.cos(a) * 0.22, 0.74, Math.sin(a) * 0.22));
      }
      g.add(at(sph(0.16, "#FFD36E"), 0, 0.76, 0));
      g.add(at(sph(0.07, "#FFF3C4", { basic: true }), 0, 0.88, 0));
      break;
    }
    case "bench": {
      const white = "#FFF8F4";
      const cushion = "#F6B8CB";
      for (let i = 0; i < 3; i++) g.add(at(rbox(1.5, 0.06, 0.16, 0.03, white), 0, 0.56, -0.12 + i * 0.18));
      g.add(at(rbox(1.42, 0.09, 0.48, 0.04, cushion), 0, 0.63, 0.06));
      for (let i = 0; i < 2; i++) g.add(at(rbox(1.44, 0.15, 0.05, 0.025, white), 0, 0.98 + i * 0.2, -0.26, -0.12));
      for (const s of [-1, 1]) {
        g.add(at(box(0.08, 1.1, 0.08, white), s * 0.7, 0.55, -0.24));
        g.add(at(box(0.08, 0.58, 0.08, white), s * 0.7, 0.29, 0.26));
        g.add(at(rbox(0.1, 0.07, 0.62, 0.03, white), s * 0.7, 0.82, 0.02));
      }
      g.add(at(heartMesh(0.24, "#F4A6C0", 0.07), 0.45, 0.72, 0.2, -0.5, 0.5, 0.15));
      break;
    }
    case "mailbox": {
      g.add(at(cyl(0.07, 0.09, 0.95, "#C9A58E", { seg: 12 }), 0, 0.48, 0));
      g.add(at(rbox(0.62, 0.42, 0.44, 0.16, "#F5A9BF"), 0, 1.12, 0));
      const lid = at(cyl(0.215, 0.215, 0.6, "#F5A9BF", { seg: 20 }), 0, 1.33, 0, 0, 0, Math.PI / 2);
      lid.scale.set(1, 1, 0.6);
      g.add(lid);
      g.add(at(box(0.34, 0.045, 0.02, "#7C5A66"), 0, 1.17, 0.223));
      g.add(at(heartMesh(0.2, "#FFFFFF", 0.05), 0, 1.0, 0.225));
      g.add(at(box(0.035, 0.34, 0.035, "#FFF0D5"), 0.36, 1.45, 0.0));
      g.add(at(heartMesh(0.14, "#E85D7C", 0.045), 0.42, 1.56, 0.0));
      g.add(at(rbox(0.36, 0.08, 0.34, 0.03, "#D9B9A6"), 0, 0.04, 0));
      break;
    }
    case "monument": {
      const stone = "#F7F2FA";
      const gold = "#F0CE86";
      g.add(at(rbox(1.1, 0.18, 1.1, 0.05, "#E9E0F0"), 0, 0.09, 0));
      g.add(at(rbox(0.85, 0.18, 0.85, 0.05, stone), 0, 0.27, 0));
      g.add(at(rbox(0.56, 0.22, 0.56, 0.05, stone), 0, 0.47, 0));
      g.add(at(cyl(0.17, 0.21, 1.05, stone, { seg: 18 }), 0, 1.1, 0));
      g.add(at(torus(0.19, 0.045, gold, { metal: 0.6, rough: 0.3, ts: 22 }), 0, 0.64, 0, Math.PI / 2));
      g.add(at(torus(0.17, 0.04, gold, { metal: 0.6, rough: 0.3, ts: 22 }), 0, 1.6, 0, Math.PI / 2));
      g.add(at(heartMesh(0.56, "#F2A9C3", 0.16, { metal: 0.2, rough: 0.35 }), 0, 2.08, 0));
      g.add(at(heartMesh(0.2, gold, 0.06, { metal: 0.7, rough: 0.28 }), 0, 2.1, 0.09));
      g.add(at(rbox(0.46, 0.2, 0.03, 0.02, gold, { metal: 0.5, rough: 0.35 }), 0, 0.47, 0.29));
      g.add(at(box(0.3, 0.03, 0.015, "#B08A4A"), 0, 0.5, 0.31));
      g.add(at(box(0.2, 0.03, 0.015, "#B08A4A"), 0, 0.44, 0.31));
      break;
    }
    case "photo_frame": {
      g.add(at(rbox(0.86, 0.07, 0.4, 0.03, "#FFFFFF"), 0, 0.035, 0));
      const pic = makeFramedPhoto(0.72, 0.86, "#FFFFFF", opts.photoTexture, opts.emoji ?? "💗");
      pic.position.set(0, 0.62, 0);
      pic.rotation.x = -0.12;
      g.add(pic);
      g.add(at(box(0.08, 0.62, 0.06, "#F3DCE6"), 0, 0.34, -0.22, 0.5));
      g.add(at(heartMesh(0.2, "#F4A6C0", 0.06), 0, 1.14, -0.03, -0.12));
      g.add(at(torus(0.2, 0.03, "#F4CE7A", { metal: 0.5, rough: 0.35 }), -0.4, 0.92, 0.02, 0.5));
      g.add(at(torus(0.2, 0.03, "#F4CE7A", { metal: 0.5, rough: 0.35 }), 0.4, 0.92, 0.02, -0.5));
      g.add(at(sph(0.07, "#F8DCE8"), -0.4, 0.72, 0.08));
      g.add(at(sph(0.07, "#E8DDF8"), 0.4, 0.72, 0.08));
      break;
    }
    default:
      g.add(at(rbox(0.6, 0.6, 0.6, 0.1, lighten("#F8DCE8", 0.2)), 0, 0.3, 0));
  }
  return g;
}
