import * as THREE from "three";
import type { PetAccessory, PetSpecies } from "@little-us/types";
import { at, box, capsule, cone, cyl, darken, disposeTree, lighten, rbox, sph, torus } from "../utils";

export interface PetRig {
  root: THREE.Group;
  update: (t: number, dt: number, moving: boolean, excited: boolean) => void;
  dispose: () => void;
}

interface SpeciesCfg {
  bodyR: number;
  bodyLen: number;
  bodyY: number;
  headR: number;
  headY: number;
  headZ: number;
  legLen: number;
  legR: number;
  legX: number;
  legZ: number;
}

const CFG: Record<PetSpecies, SpeciesCfg> = {
  cat: { bodyR: 0.2, bodyLen: 0.38, bodyY: 0.34, headR: 0.23, headY: 0.56, headZ: 0.3, legLen: 0.24, legR: 0.052, legX: 0.125, legZ: 0.16 },
  dog: { bodyR: 0.22, bodyLen: 0.46, bodyY: 0.38, headR: 0.235, headY: 0.64, headZ: 0.33, legLen: 0.28, legR: 0.06, legX: 0.14, legZ: 0.18 },
  rabbit: { bodyR: 0.21, bodyLen: 0.26, bodyY: 0.32, headR: 0.21, headY: 0.54, headZ: 0.27, legLen: 0.16, legR: 0.055, legX: 0.13, legZ: 0.13 },
};

export function createPetRig(pet: { species: PetSpecies; color: string; accessory: PetAccessory }): PetRig {
  const species: PetSpecies = pet.species === "dog" || pet.species === "rabbit" ? pet.species : "cat";
  const cfg = CFG[species];
  const color = pet.color || "#FFF0D5";
  const light = lighten(color, 0.5);
  const shade = darken(color, 0.14);
  const accessory: PetAccessory = pet.accessory || "none";
  const DARK = "#3B2C38";

  const root = new THREE.Group();
  root.name = `pet-${species}`;
  const body = new THREE.Group();
  root.add(body);

  // Body
  const bodyMesh = at(capsule(cfg.bodyR, cfg.bodyLen, color, { rad: 16, cap: 6 }), 0, cfg.bodyY, 0, Math.PI / 2);
  bodyMesh.scale.set(1, 1, 0.94);
  body.add(bodyMesh);
  const belly = at(sph(cfg.bodyR * 0.82, light), 0, cfg.bodyY - 0.045, cfg.bodyLen * 0.22);
  belly.scale.set(0.86, 0.72, 0.95);
  body.add(belly);

  // Legs
  const legPivots: THREE.Group[] = [];
  const legPositions: [number, number][] = [
    [-cfg.legX, cfg.legZ],
    [cfg.legX, cfg.legZ],
    [-cfg.legX, -cfg.legZ],
    [cfg.legX, -cfg.legZ],
  ];
  for (const [lx, lz] of legPositions) {
    const pivot = new THREE.Group();
    pivot.position.set(lx, cfg.legLen, lz);
    if (species === "rabbit" && lz < 0) {
      // big fluffy hind feet
      pivot.add(at(rbox(0.11, 0.09, 0.26, 0.04, color), 0, -cfg.legLen + 0.0, 0.06));
      pivot.add(at(sph(0.055, light), 0, -cfg.legLen + 0.02, 0.19));
    } else {
      pivot.add(at(capsule(cfg.legR, cfg.legLen - 0.06, color), 0, -cfg.legLen / 2, 0));
      pivot.add(at(sph(cfg.legR * 1.12, species === "dog" ? light : lighten(color, 0.3)), 0, -cfg.legLen + 0.03, 0.02));
    }
    body.add(pivot);
    legPivots.push(pivot);
  }

  // Tail
  const tail = new THREE.Group();
  if (species === "cat") {
    tail.position.set(0, cfg.bodyY + 0.1, -cfg.bodyLen / 2 - cfg.bodyR * 0.72);
    tail.add(at(capsule(0.045, 0.26, color), 0, 0.18, -0.04, 0.5, 0, 0));
    tail.add(at(sph(0.06, light), 0, 0.36, -0.12));
  } else if (species === "dog") {
    tail.position.set(0, cfg.bodyY + 0.12, -cfg.bodyLen / 2 - cfg.bodyR * 0.78);
    tail.add(at(cone(0.065, 0.3, color), 0, 0.14, -0.06, -0.6, 0, 0));
    tail.add(at(sph(0.05, light), 0, 0.28, -0.15));
  } else {
    tail.position.set(0, cfg.bodyY + 0.02, -cfg.bodyLen / 2 - cfg.bodyR * 0.86);
    tail.add(at(sph(0.11, "#FFFFFF"), 0, 0, 0));
  }
  body.add(tail);

  // Head
  const head = new THREE.Group();
  head.position.set(0, cfg.headY, cfg.headZ);
  body.add(head);
  head.add(sph(cfg.headR, color, { ws: 20, hs: 14 }));

  // Cheeks / muzzle
  if (species === "cat") {
    const muzzle = at(sph(0.1, light), 0, -0.055, cfg.headR * 0.72);
    muzzle.scale.set(1.25, 0.78, 0.72);
    head.add(muzzle);
    head.add(at(sph(0.032, "#F08CA8"), 0, -0.02, cfg.headR * 0.72 + 0.075));
    // ears
    for (const side of [-1, 1]) {
      head.add(at(cone(0.09, 0.19, color, { seg: 12 }), side * 0.135, cfg.headR - 0.015, -0.01, 0, 0, -side * 0.28));
      head.add(at(cone(0.052, 0.12, "#F7B8CB", { seg: 10 }), side * 0.135, cfg.headR - 0.02, 0.02, 0.1, 0, -side * 0.28));
    }
  } else if (species === "dog") {
    const muzzle = at(rbox(0.2, 0.15, 0.17, 0.07, light), 0, -0.06, cfg.headR * 0.7);
    head.add(muzzle);
    head.add(at(sph(0.045, DARK), 0, -0.03, cfg.headR * 0.7 + 0.09));
    for (const side of [-1, 1]) {
      const ear = at(sph(0.1, shade), side * 0.225, 0.0, -0.02, 0, 0, side * 0.3);
      ear.scale.set(0.55, 1.45, 0.75);
      head.add(ear);
    }
  } else {
    head.add(at(sph(0.032, "#F08CA8"), 0, -0.035, cfg.headR * 0.92));
    for (const side of [-1, 1]) {
      const ear = at(capsule(0.062, 0.26, color, { rad: 12, cap: 5 }), side * 0.085, cfg.headR + 0.17, -0.02, -0.1, 0, -side * 0.13);
      head.add(ear);
      const inner = at(capsule(0.036, 0.2, "#F7B8CB", { rad: 10, cap: 4 }), side * 0.085, cfg.headR + 0.17, 0.012, -0.1, 0, -side * 0.13);
      head.add(inner);
    }
  }

  // Eyes, highlights, blush
  for (const side of [-1, 1]) {
    const ex = side * 0.092;
    const ey = 0.03;
    const ez = cfg.headR * 0.82;
    const eye = at(sph(0.04, DARK, { ws: 12, hs: 10 }), ex, ey, ez, 0, side * 0.3, 0);
    eye.scale.set(0.85, 1.12, 0.45);
    head.add(eye);
    head.add(at(sph(0.014, "#FFFFFF", { basic: true }), ex + 0.012, ey + 0.02, ez + 0.022));
    const blush = at(sph(0.05, "#FF8FAE", { transparent: true, opacity: 0.55 }), side * 0.15, -0.04, cfg.headR * 0.68, 0, side * 0.5, 0);
    blush.scale.set(1.2, 0.62, 0.25);
    head.add(blush);
  }

  // Accessory
  const neckY = cfg.headY - cfg.headR * 0.62;
  const neckZ = cfg.headZ - 0.02;
  if (accessory === "ribbon") {
    for (const side of [-1, 1]) {
      const loop = at(sph(0.075, "#F4A6C0"), side * 0.075, 0, 0);
      loop.scale.set(1.1, 0.72, 0.45);
      const g = new THREE.Group();
      g.add(loop);
      g.position.set(side * 0.0, neckY, neckZ + cfg.bodyR * 0.8);
      g.rotation.set(-0.5, 0, side * 0.5);
      g.translateX(side * 0.065);
      body.add(g);
    }
    body.add(at(sph(0.04, "#E98FAE"), 0, neckY + 0.02, neckZ + cfg.bodyR * 0.95));
  } else if (accessory === "bell") {
    body.add(at(torus(cfg.bodyR * 0.92, 0.02, "#E98FAE", { ts: 20 }), 0, neckY, neckZ, Math.PI / 2 - 0.25));
    body.add(at(sph(0.06, "#F4CE7A", { metal: 0.55, rough: 0.3 }), 0, neckY - 0.09, neckZ + cfg.bodyR * 0.9));
    body.add(at(sph(0.016, "#8A6A2A"), 0, neckY - 0.115, neckZ + cfg.bodyR * 0.9 + 0.05));
  } else if (accessory === "scarf") {
    body.add(at(torus(cfg.bodyR * 0.94, 0.05, "#E98FAE", { ts: 22 }), 0, neckY, neckZ, Math.PI / 2 - 0.22));
    body.add(at(rbox(0.12, 0.24, 0.06, 0.03, "#E98FAE"), 0.15, neckY - 0.13, neckZ + cfg.bodyR * 0.62, 0.15, 0, 0.15));
    body.add(at(rbox(0.12, 0.05, 0.065, 0.02, "#FFF0D5"), 0.17, neckY - 0.23, neckZ + cfg.bodyR * 0.68, 0.15, 0, 0.15));
  } else if (accessory === "flower") {
    const fl = new THREE.Group();
    fl.position.set(0.13, cfg.headR * 0.78, cfg.headZ + 0.05);
    fl.rotation.set(0.2, 0.3, -0.25);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      fl.add(at(sph(0.045, "#FFFFFF", { ws: 10, hs: 8 }), Math.cos(a) * 0.06, Math.sin(a) * 0.06, 0));
    }
    fl.add(at(sph(0.04, "#FFD36E"), 0, 0, 0.02));
    body.add(fl);
  } else if (accessory === "glasses") {
    const frame = "#5C4A58";
    for (const side of [-1, 1]) {
      body.add(at(torus(0.07, 0.013, frame, { ts: 18 }), side * 0.092, cfg.headY + 0.03, cfg.headZ + cfg.headR * 0.86, 0, side * 0.3, 0));
    }
    body.add(at(box(0.06, 0.018, 0.02, frame), 0, cfg.headY + 0.05, cfg.headZ + cfg.headR * 0.9));
  }

  const baseY = 0;
  const update = (t: number, dt: number, moving: boolean, excited: boolean): void => {
    const k = 1 - Math.exp(-14 * Math.min(0.05, Math.max(0.001, dt)));
    const freq = moving ? (excited ? 13 : 10) : 2.2;
    const hop = species === "rabbit" ? 0.13 : 0.045;
    const bob = moving ? Math.abs(Math.sin(t * freq)) * hop : Math.sin(t * 2.2) * 0.012;
    body.position.y = baseY + bob;
    body.rotation.x = excited ? -0.06 : 0;

    legPivots.forEach((leg, i) => {
      const phase = i === 0 || i === 3 ? 0 : Math.PI;
      const target = moving ? Math.sin(t * freq + phase) * (species === "rabbit" ? 0.35 : 0.6) : 0;
      leg.rotation.x += (target - leg.rotation.x) * k;
    });

    // tail wag / wiggle
    const wag = Math.sin(t * (moving || excited ? 11 : 3.2)) * (excited ? 0.75 : 0.4);
    if (species === "rabbit") {
      tail.rotation.y = wag * 0.6;
      const s = 1 + Math.abs(wag) * 0.12;
      tail.scale.setScalar(s);
    } else {
      tail.rotation.z = wag;
      tail.rotation.x = species === "dog" ? 0 : Math.sin(t * 1.6) * 0.15;
    }

    head.rotation.z += ((moving ? Math.sin(t * freq * 0.5) * 0.06 : Math.sin(t * 1.3) * 0.08) - head.rotation.z) * k;
    head.rotation.x += ((excited ? -0.15 : 0) - head.rotation.x) * k;
    head.rotation.y += ((moving ? 0 : Math.sin(t * 0.6) * 0.18) - head.rotation.y) * k;

    if (accessory === "ribbon") {
      // no-op: ribbon pieces are static children
    }
  };

  update(0, 0.016, false, false);

  return {
    root,
    update,
    dispose: () => disposeTree(root),
  };
}
