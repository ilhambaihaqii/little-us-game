import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { at, box, cone, cyl, darken, disposeTree, heartMesh, lighten, mat, rbox, sph, starMesh, torus } from "../utils";
import type { GraphicsQuality } from "../quality";

export interface WorldDecorHandle {
  group: THREE.Group;
  /** Updates emissive lamps, fairy lights and interior warm point lights. */
  setNight: (nightAmt: number, duskAmt: number) => void;
  setQuality: (q: GraphicsQuality) => void;
  update: (dt: number, time: number) => void;
  dispose: () => void;
}

const WOOD = "#E3C3A2";
const WOOD_DARK = "#C08F68";
const WHITE = "#FFFBF7";
const LAMP_POST = "#6B5B72";

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function distToPolyline(x: number, z: number, pts: THREE.Vector3[]): number {
  let best = 1e9;
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i];
    const b = pts[i + 1];
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const len2 = dx * dx + dz * dz || 1;
    const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / len2));
    const d = Math.hypot(x - (a.x + dx * t), z - (a.z + dz * t));
    if (d < best) best = d;
  }
  return best;
}

/** Handcrafted architectural & garden decor layered on top of the base environment. */
export function createWorldDecor(parent: THREE.Group, opts: { quality: GraphicsQuality }): WorldDecorHandle {
  const group = new THREE.Group();
  group.name = "world-decor";
  parent.add(group);

  let quality = opts.quality;
  let nightNow = 0;
  let duskNow = 0;
  const rng = mulberry32(20260214);

  // Shared dynamic materials (updated at runtime)
  const glowMat = new THREE.MeshStandardMaterial({ color: "#FFF1CF", emissive: "#FFC470", emissiveIntensity: 0.15, roughness: 0.35, metalness: 0 });
  glowMat.userData.own = true;
  const fairyMat = new THREE.MeshBasicMaterial({ color: "#CBBE9F" });
  fairyMat.userData.own = true;
  const fairyDim = new THREE.Color("#8A8078");
  const fairyBright = new THREE.Color("#FFE7A8");

  // Warm interior lights (disabled on Low quality / daytime)
  const makeWarmLight = (x: number, y: number, z: number, dist: number) => {
    const l = new THREE.PointLight("#FFC98A", 0, dist, 2);
    l.position.set(x, y, z);
    l.visible = false;
    group.add(l);
    return l;
  };
  const pointLights = [makeWarmLight(0, 2.0, 1.2, 11), makeWarmLight(-8.5, 1.9, -5.2, 10), makeWarmLight(10.5, 1.9, -5.2, 10)];

  // ── Curved stepping-stone paths ────────────────────────────────────────────
  const PATH_A: [number, number][] = [
    [0, 7.55], [0.55, 8.5], [1.2, 9.35], [2.1, 10.15], [3.1, 11.0], [3.9, 12.1],
    [4.9, 13.1], [6.0, 14.1], [7.2, 14.85],
  ];
  const PATH_POND: [number, number][] = [
    [4.35, 12.3], [5.9, 12.2], [7.7, 11.3], [9.7, 10.8], [11.25, 10.9],
  ];
  const PATH_B: [number, number][] = [
    [0, 7.55], [-0.7, 8.3], [-1.2, 9.2], [-1.6, 10.2], [-2.2, 11.0], [-3.0, 12.1],
    [-4.6, 12.9], [-6.6, 13.1], [-8.6, 13.0], [-10.4, 13.5], [-12.0, 12.8],
  ];
  const pathSamples: THREE.Vector3[] = [];
  const stoneGeo = new THREE.CylinderGeometry(0.42, 0.48, 0.07, 12);
  const heartStones: THREE.Mesh[] = [];
  const addStonePath = (pts: [number, number][], count: number, heartAt: number[]) => {
    const curve = new THREE.CatmullRomCurve3(pts.map(([x, z]) => new THREE.Vector3(x, 0.035, z)));
    const samples = curve.getPoints(40);
    for (let i = 1; i < samples.length; i += 2) pathSamples.push(samples[i]);
    for (let i = 0; i < count; i++) {
      const u = (i + 0.5) / count;
      const p = curve.getPoint(u);
      const edge = curve.getTangent(u);
      if (heartAt.includes(i)) {
        const hs = heartMesh(0.72 + (i % 2) * 0.08, i % 2 ? "#F8DCE8" : "#F4C6D6", 0.07, { rough: 0.85 });
        hs.position.set(p.x, 0.075, p.z);
        hs.rotation.set(-Math.PI / 2, 0, -Math.atan2(edge.x, edge.z) + Math.PI);
        hs.receiveShadow = true;
        group.add(hs);
        heartStones.push(hs);
        continue;
      }
      const stone = new THREE.Mesh(stoneGeo, mat(i % 2 ? "#EDE3D8" : "#F2E9DE", { rough: 0.9 }));
      const off = ((i * 37) % 7) - 3;
      stone.position.set(p.x - edge.z * off * 0.025, 0.035, p.z + edge.x * off * 0.025);
      stone.scale.set(1 + ((i * 5) % 3) * 0.09, 1, 0.84 - ((i * 3) % 2) * 0.06);
      stone.rotation.y = i * 1.17;
      stone.receiveShadow = true;
      group.add(stone);
      if (i % 2 === 0) {
        for (const s of [-1, 1]) {
          const pebble = sph(0.065 + ((i + s) % 3) * 0.012, i % 3 ? "#D8CFC5" : "#E7DCD1", { rough: 0.95, ws: 8, hs: 6 });
          pebble.position.set(p.x + edge.z * s * 0.58, 0.04, p.z - edge.x * s * 0.58);
          pebble.scale.y = 0.6;
          group.add(pebble);
        }
      }
    }
  };
  addStonePath(PATH_A, 13, [4, 9]);
  addStonePath(PATH_POND, 9, [3, 6]);
  addStonePath(PATH_B, 17, [5, 12]);

  // ── Gazebo (menghadap ke rumah) ────────────────────────────────────────────
  {
    const gz = new THREE.Group();
    gz.position.set(8.0, 0, 16.9);
    group.add(gz);
    const deck = at(cyl(1.72, 1.8, 0.09, "#EBD8C2", { seg: 8, rough: 0.85 }), 0, 0.045, 0);
    deck.rotation.y = Math.PI / 8;
    deck.receiveShadow = true;
    gz.add(deck);
    const inner = at(cyl(1.56, 1.56, 0.03, "#F8EDE0", { seg: 8, rough: 0.85 }), 0, 0.095, 0);
    inner.rotation.y = Math.PI / 8;
    gz.add(inner);
    // entrance steps face the house (-z)
    gz.add(at(rbox(1.3, 0.06, 0.5, 0.03, "#E3CDB5"), 0, 0.03, -1.95));
    gz.add(at(rbox(1.5, 0.035, 0.44, 0.02, "#EBD8C2"), 0, 0.012, -2.3));
    const R = 1.55;
    const present = [0, 1, 2, 3, 4, 7];
    const postAt = (k: number): [number, number] => {
      const a = ((k * 45 + 22.5) * Math.PI) / 180;
      return [Math.cos(a) * R, Math.sin(a) * R];
    };
    for (const k of present) {
      const [px, pz] = postAt(k);
      const post = rbox(0.125, 2.02, 0.125, 0.035, WHITE);
      post.castShadow = true;
      gz.add(at(post, px, 1.13, pz));
      gz.add(at(rbox(0.19, 0.12, 0.19, 0.035, lighten(WHITE, 0.2)), px, 2.12, pz));
      gz.add(at(rbox(0.2, 0.1, 0.2, 0.035, lighten(WHITE, 0.2)), px, 0.2, pz));
    }
    const railPairs: [number, number][] = [[0, 1], [1, 2], [2, 3], [3, 4], [7, 0]];
    for (const [ka, kb] of railPairs) {
      const pa = postAt(ka);
      const pb = postAt(kb);
      const mx = (pa[0] + pb[0]) / 2;
      const mz = (pa[1] + pb[1]) / 2;
      const len = Math.hypot(pa[0] - pb[0], pa[1] - pb[1]);
      const ry = Math.atan2(-(pb[1] - pa[1]), pb[0] - pa[0]);
      for (const [ry2, hgt, col] of [[1.06, 0.085, WHITE], [0.76, 0.05, "#F8DCE8"], [0.46, 0.05, "#F8DCE8"]] as [number, number, string][]) {
        gz.add(at(rbox(len + 0.04, hgt, 0.07, 0.03, col), mx, ry2, mz).rotateY(ry));
      }
    }
    const roof = at(cone(2.22, 1.1, "#E7A9C2", { seg: 8, rough: 0.75 }), 0, 2.72, 0);
    roof.rotation.y = Math.PI / 8;
    roof.castShadow = true;
    gz.add(roof);
    gz.add(at(torus(1.92, 0.075, WHITE, { ts: 8, rs: 6 }), 0, 2.2, 0, Math.PI / 2));
    gz.add(at(heartMesh(0.36, "#F4B6C8", 0.09, { rough: 0.6 }), 0, 3.45, 0));
    // interior bench (back side, facing the entrance) + cushions
    gz.add(at(rbox(1.5, 0.09, 0.42, 0.04, "#FFF6EC"), 0, 0.56, 0.95));
    gz.add(at(rbox(1.5, 0.5, 0.09, 0.04, "#FFF6EC"), 0, 0.86, 1.17));
    for (const s of [-1, 0, 1]) {
      const cushion = at(sph(0.2, s === 0 ? "#F8DCE8" : s < 0 ? "#DDF0DE" : "#E8DDF8", { rough: 0.9 }), s * 0.46, 0.68, 0.92);
      cushion.scale.set(1.05, 0.42, 0.86);
      gz.add(cushion);
    }
    // hanging lantern + fairy bulbs around the roof edge
    gz.add(at(cyl(0.018, 0.018, 0.3, "#8A6A58", { seg: 6 }), 0, 2.05, 0.3));
    const hangGlow = at(sph(0.17, "#FFF1CF", { rough: 0.25 }), 0, 1.84, 0.3);
    hangGlow.material = glowMat;
    gz.add(hangGlow);
    for (let i = 0; i < 8; i++) {
      const a = ((i * 45 + 22.5) * Math.PI) / 180;
      const bulb = at(sph(0.062, "#FFF1CF", { basic: true, ws: 8, hs: 6 }), Math.cos(a) * 1.94, 2.17, Math.sin(a) * 1.94);
      bulb.material = fairyMat;
      gz.add(bulb);
    }
  }

  // ── Play area: sandbox + toys + pinwheel ───────────────────────────────────
  const pinwheel = new THREE.Group();
  {
    const sb = new THREE.Group();
    sb.position.set(14.9, 0, 17.05);
    group.add(sb);
    sb.add(at(rbox(2.0, 0.15, 1.5, 0.045, WOOD, { rough: 0.85 }), 0, 0.075, 0));
    sb.add(at(rbox(1.76, 0.09, 1.26, 0.03, "#F6E3BE", { rough: 1 }), 0, 0.13, 0));
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) sb.add(at(rbox(0.2, 0.26, 0.2, 0.045, WOOD_DARK, { rough: 0.85 }), sx * 0.96, 0.13, sz * 0.71));
    // sand mound + little castle
    const mound = at(sph(0.3, "#F3DFB8", { rough: 1 }), -0.42, 0.16, -0.2);
    mound.scale.set(1.3, 0.45, 1);
    sb.add(mound);
    sb.add(at(cyl(0.12, 0.15, 0.2, "#EFD7AC", { seg: 10, rough: 1 }), -0.4, 0.31, -0.2));
    sb.add(at(cone(0.14, 0.18, "#F4B6C8", { seg: 10, rough: 0.7 }), -0.4, 0.5, -0.2));
    // bucket + spade
    sb.add(at(cyl(0.16, 0.115, 0.24, "#9CC7E8", { seg: 16, rough: 0.5 }), 0.55, 0.31, 0.26));
    sb.add(at(torus(0.16, 0.018, "#6FA8D0", { ts: 18 }), 0.55, 0.44, 0.26, Math.PI / 2));
    sb.add(at(torus(0.12, 0.016, "#6FA8D0", { ts: 16, arc: Math.PI }), 0.55, 0.38, 0.26, 0, 0.4, 0));
    sb.add(at(cyl(0.018, 0.018, 0.42, "#F4CE7A", { seg: 6 }), 0.2, 0.22, 0.34, 0, 0, 1.05));
    const spadeHead = at(sph(0.065, "#F4CE7A", { rough: 0.5 }), 0.38, 0.16, 0.34);
    spadeHead.scale.set(1.1, 0.45, 0.85);
    sb.add(spadeHead);
    // beach ball
    const ball = new THREE.Group();
    ball.position.set(-0.08, 0.34, 0.3);
    ball.add(at(sph(0.2, "#FFF6F0", { rough: 0.55, ws: 16, hs: 12 }), 0, 0, 0));
    ball.add(at(torus(0.197, 0.045, "#F4B6C8", { ts: 20, rough: 0.6 }), 0, 0, 0, Math.PI / 2));
    ball.add(at(torus(0.197, 0.045, "#A8D8C0", { ts: 20, rough: 0.6 }), 0, 0, 0, 0, 0, Math.PI / 2));
    ball.add(at(torus(0.197, 0.045, "#F7D08A", { ts: 20, rough: 0.6 }), 0, 0, 0, 0, Math.PI / 2, 0));
    ball.rotation.set(0.5, 0.3, 0.2);
    sb.add(ball);
    // pinwheel
    const stick = new THREE.Group();
    stick.position.set(0.74, 0, -0.5);
    sb.add(stick);
    stick.add(at(cyl(0.022, 0.028, 0.92, "#FFF6EC", { seg: 8 }), 0, 0.58, 0));
    pinwheel.position.set(0, 1.08, 0.03);
    stick.add(pinwheel);
    const pwCols = ["#F4A6C0", "#F7D08A", "#A8D8C0", "#C7B2EC"];
    for (let i = 0; i < 4; i++) {
      const blade = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.25, 4), mat(pwCols[i], { rough: 0.55 }));
      blade.rotation.set(0, 0, (i * Math.PI) / 2);
      blade.position.set(Math.cos((i * Math.PI) / 2 + 0.6) * 0.1, Math.sin((i * Math.PI) / 2 + 0.6) * 0.1, 0);
      blade.scale.set(1, 1, 0.25);
      pinwheel.add(blade);
    }
    pinwheel.add(at(sph(0.045, "#FFF6EC", { rough: 0.4 }), 0, 0, 0.05));
  }

  // ── Garden lamp posts ──────────────────────────────────────────────────────
  const lampPositions: [number, number][] = [[-5.2, 7.4], [2.9, 8.0], [-5.7, 12.7], [9.7, 8.9], [-9.6, 15.3], [9.4, 14.0]];
  for (const [lx, lz] of lampPositions) {
    const lp = new THREE.Group();
    lp.position.set(lx, 0, lz);
    group.add(lp);
    lp.add(at(cyl(0.2, 0.25, 0.16, "#E8DFD4", { seg: 12, rough: 0.9 }), 0, 0.08, 0));
    const post = at(cyl(0.05, 0.075, 1.6, LAMP_POST, { seg: 12, rough: 0.55, metal: 0.25 }), 0, 0.94, 0);
    post.castShadow = true;
    lp.add(post);
    lp.add(at(torus(0.08, 0.025, LAMP_POST, { ts: 14, rough: 0.5, metal: 0.25 }), 0, 1.73, 0, Math.PI / 2));
    lp.add(at(rbox(0.26, 0.045, 0.26, 0.02, LAMP_POST), 0, 1.76, 0));
    const glass = at(rbox(0.19, 0.26, 0.19, 0.045, "#FFF1CF", { rough: 0.3 }), 0, 1.91, 0);
    glass.material = glowMat;
    lp.add(glass);
    for (const [cx, cz] of [[-1, -1], [-1, 1], [1, -1], [1, 1]] as [number, number][]) lp.add(at(box(0.028, 0.28, 0.028, LAMP_POST), cx * 0.1, 1.91, cz * 0.1));
    lp.add(at(cone(0.2, 0.17, LAMP_POST, { seg: 6, rough: 0.55, metal: 0.2 }), 0, 2.115, 0));
    lp.add(at(sph(0.036, "#F4CE7A", { metal: 0.5, rough: 0.35 }), 0, 2.22, 0));
    const petal = at(sph(0.05, "#F4A6C0", { rough: 0.6 }), 0.13, 0.38, 0.12);
    petal.scale.set(1.1, 0.6, 1.1);
    lp.add(petal);
  }

  // ── Rocks & pebble clusters ────────────────────────────────────────────────
  const rocks: [number, number, number][] = [[-17.8, 6.8, 0.7], [17.6, 6.6, 0.68], [-4.9, 18.45, 0.56], [3.5, 18.45, 0.62], [18.3, 17.6, 0.62], [10.6, 18.85, 0.44], [-13.6, 6.3, 0.58], [13.9, 6.4, 0.54], [-2.6, 18.7, 0.42], [1.9, 18.3, 0.46]];
  const rockGeo = new THREE.DodecahedronGeometry(1, 0);
  rocks.forEach(([rx, rz, rs], i) => {
    const rock = new THREE.Mesh(rockGeo, mat(i % 3 === 0 ? "#CFC7C0" : i % 3 === 1 ? "#BDB5AE" : "#DDD4CC", { rough: 0.95 }));
    rock.position.set(rx, rs * 0.42, rz);
    rock.scale.set(rs, rs * 0.72, rs * 0.92);
    rock.rotation.set(i * 0.7, i * 1.3, i * 0.4);
    rock.castShadow = false;
    rock.receiveShadow = true;
    group.add(rock);
    const small = new THREE.Mesh(rockGeo, mat("#D5CDC5", { rough: 0.95 }));
    small.position.set(rx + rs * 0.85, rs * 0.18, rz + rs * 0.3);
    small.scale.setScalar(rs * 0.38);
    small.rotation.set(i, i * 2, i * 0.5);
    group.add(small);
  });
  // ── Instanced wild grass & meadow flowers (wind-animated, quality scaled) ──
  const windUniforms: { value: number }[] = [];
  const windify = (material: THREE.MeshLambertMaterial, amount: number, height: number): void => {
    const u = { value: 0 };
    windUniforms.push(u);
    material.onBeforeCompile = (shader) => {
      shader.uniforms.uWindTime = u;
      shader.vertexShader =
        "uniform float uWindTime;\n" +
        shader.vertexShader.replace(
          "#include <begin_vertex>",
          `#include <begin_vertex>
          #ifdef USE_INSTANCING
            float wPh = instanceMatrix[3].x * 0.63 + instanceMatrix[3].z * 0.47;
            float wAmp = clamp(position.y / ${height.toFixed(2)}, 0.0, 1.0);
            transformed.x += sin(uWindTime * 1.9 + wPh) * ${amount.toFixed(3)} * wAmp;
            transformed.z += cos(uWindTime * 1.5 + wPh * 1.3) * ${(amount * 0.6).toFixed(3)} * wAmp;
          #endif`,
        );
    };
    material.customProgramCacheKey = () => `wind_${amount}_${height}`;
    material.needsUpdate = true;
  };

  const GARDEN_CLEAR: [number, number, number][] = [
    [0.2, 11.6, 1.8], [-3.4, 8.6, 1.25], [-8.6, 9.6, 1.55], [-14.5, 8.6, 1.35], [11.5, 14.6, 1.7],
    [5.2, 8.4, 0.55], [-5.6, 11.2, 1.0], [4.8, 15.4, 1.25], [11.4, 9.4, 0.6], [-13.2, 9.2, 1.1],
    [-12.5, 15.2, 1.45], [17.4, 9.9, 1.25], [-1.35, 7.0, 0.55], [1.35, 7.0, 0.55],
    ...lampPositions.map(([lx, lz]) => [lx, lz, 0.5] as [number, number, number]),
  ];
  const blockedDecor = (x: number, z: number, margin = 0): boolean => {
    if (Math.abs(x) > 19.15 - margin || z < 6.05 + margin || z > 19.15 - margin) return true;
    const pdx = (x - 14.8) / (2.95 + margin);
    const pdz = (z - 11.7) / (2.5 + margin);
    if (pdx * pdx + pdz * pdz < 1) return true;
    if (Math.hypot(x - 8.0, z - 16.9) < 2.15 + margin) return true;
    if (Math.abs(x - 14.9) < 1.3 + margin && Math.abs(z - 17.05) < 1.05 + margin) return true;
    if (x > -11.5 - margin && x < -5.5 + margin && z > 15.6 - margin) return true;
    for (const [cx, cz, cr] of GARDEN_CLEAR) if (Math.hypot(x - cx, z - cz) < cr + margin) return true;
    if (distToPolyline(x, z, pathSamples) < 0.62 + margin) return true;
    return false;
  };

  // Grass tufts: hand-built triangles with upward normals + grayscale vertex colors (tinted per instance).
  const grassGeo = new THREE.BufferGeometry();
  {
    const pos: number[] = [];
    const col: number[] = [];
    const nor: number[] = [];
    const BLADES = 5;
    for (let b = 0; b < BLADES; b++) {
      const a = (b / BLADES) * Math.PI * 2 + b * 0.7;
      const ox = Math.cos(a * 1.9) * 0.05;
      const oz = Math.sin(a * 1.9) * 0.05;
      const dx = Math.cos(a);
      const dz = Math.sin(a);
      const w = 0.028 + (b % 2) * 0.012;
      const h = 0.2 + ((b * 3) % 4) * 0.055;
      const leanX = (b - 2) * 0.028;
      const leanZ = ((b * 2) % 3 - 1) * 0.03;
      // base-left, base-right, tip
      pos.push(ox - dx * w, 0, oz - dz * w, ox + dx * w, 0, oz + dz * w, ox + leanX, h, oz + leanZ);
      col.push(0.68, 0.76, 0.7, 0.68, 0.76, 0.7, 1.08, 1.08, 1.02);
      nor.push(0, 1, 0, 0, 1, 0, 0, 1, 0);
    }
    grassGeo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    grassGeo.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
    grassGeo.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  }
  const grassMat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  grassMat.userData.own = true;
  windify(grassMat, 0.085, 0.4);
  const GRASS_MAX = 640;
  const grass = new THREE.InstancedMesh(grassGeo, grassMat, GRASS_MAX);
  grass.name = "wild-grass";
  grass.frustumCulled = false;
  const GRASS_COLORS = ["#A6D7B2", "#B6E0BC", "#98CCAA", "#C4E8C5", "#B0DCB9", "#A0D4B6"];
  {
    const dummyG = new THREE.Object3D();
    const tint = new THREE.Color();
    let placed = 0;
    let guard = 0;
    while (placed < GRASS_MAX && guard++ < 20000) {
      const x = -19.1 + rng() * 38.2;
      const z = 6.1 + rng() * 13.0;
      if (blockedDecor(x, z)) continue;
      dummyG.position.set(x, 0, z);
      dummyG.rotation.set(0, rng() * Math.PI * 2, 0);
      const s = 0.7 + rng() * 0.8;
      dummyG.scale.set(s * (0.85 + rng() * 0.4), s * (0.75 + rng() * 0.55), s);
      dummyG.updateMatrix();
      grass.setMatrixAt(placed, dummyG.matrix);
      grass.setColorAt(placed, tint.set(GRASS_COLORS[placed % GRASS_COLORS.length]));
      placed++;
    }
    grass.count = placed;
    grass.instanceMatrix.needsUpdate = true;
    if (grass.instanceColor) grass.instanceColor.needsUpdate = true;
  }
  group.add(grass);

  // Meadow flowers: stems + flower heads as two InstancedMeshes sharing transforms.
  {
    const petalSrc = new THREE.SphereGeometry(0.052, 6, 4);
    const parts: THREE.BufferGeometry[] = [];
    const paint = (g: THREE.BufferGeometry, r: number, gg: number, b: number): THREE.BufferGeometry => {
      const n = g.attributes.position.count;
      const arr = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) {
        arr[i * 3] = r;
        arr[i * 3 + 1] = gg;
        arr[i * 3 + 2] = b;
      }
      g.setAttribute("color", new THREE.BufferAttribute(arr, 3));
      return g;
    };
    for (let i = 0; i < 5; i++) {
      const p = petalSrc.clone();
      p.scale(0.86, 0.34, 1.25);
      p.translate(0, 0.255, 0.07);
      p.rotateY((i / 5) * Math.PI * 2);
      parts.push(paint(p, 1, 1, 1));
    }
    const core = new THREE.SphereGeometry(0.04, 6, 4);
    core.scale(1, 0.78, 1);
    core.translate(0, 0.272, 0);
    parts.push(paint(core, 1, 0.86, 0.46));
    const headGeo = mergeGeometries(parts, false);
    for (const p of parts) p.dispose();
    petalSrc.dispose();
    if (headGeo) headGeo.computeBoundingSphere();
    const stemGeo = new THREE.CylinderGeometry(0.011, 0.016, 0.24, 4);
    stemGeo.translate(0, 0.12, 0);
    const stemMat = new THREE.MeshLambertMaterial({ color: "#7FBD92" });
    stemMat.userData.own = true;
    windify(stemMat, 0.055, 0.3);
    const headMat = new THREE.MeshLambertMaterial({ vertexColors: true });
    headMat.userData.own = true;
    windify(headMat, 0.07, 0.32);
    const FLOWER_MAX = 300;
    const stems = new THREE.InstancedMesh(stemGeo, stemMat, FLOWER_MAX);
    const heads = new THREE.InstancedMesh(headGeo ?? new THREE.SphereGeometry(0.05, 6, 4), headMat, FLOWER_MAX);
    stems.name = "wildflower-stems";
    heads.name = "wildflower-heads";
    stems.frustumCulled = false;
    heads.frustumCulled = false;
    const FLOWER_COLORS = ["#FFFFFF", "#FFC3D9", "#FFE08C", "#D4C0F4", "#FFB2A2", "#FFF1B8"];
    const dummyF = new THREE.Object3D();
    const tint = new THREE.Color();
    let placed = 0;
    let guard = 0;
    while (placed < FLOWER_MAX && guard++ < 6000) {
      const cx = -18.6 + rng() * 37.2;
      const cz = 6.4 + rng() * 12.4;
      if (blockedDecor(cx, cz, 0.15)) continue;
      const cluster = 2 + Math.floor(rng() * 4);
      for (let k = 0; k < cluster && placed < FLOWER_MAX; k++) {
        const fx = cx + (k === 0 ? 0 : (rng() - 0.5) * 0.8);
        const fz = cz + (k === 0 ? 0 : (rng() - 0.5) * 0.8);
        if (blockedDecor(fx, fz, 0.15)) continue;
        dummyF.position.set(fx, 0, fz);
        dummyF.rotation.set(0, rng() * Math.PI * 2, 0);
        const s = 0.8 + rng() * 0.6;
        dummyF.scale.setScalar(s);
        dummyF.updateMatrix();
        stems.setMatrixAt(placed, dummyF.matrix);
        heads.setMatrixAt(placed, dummyF.matrix);
        heads.setColorAt(placed, tint.set(FLOWER_COLORS[Math.floor(rng() * FLOWER_COLORS.length)]));
        placed++;
      }
    }
    stems.count = placed;
    heads.count = placed;
    stems.instanceMatrix.needsUpdate = true;
    heads.instanceMatrix.needsUpdate = true;
    if (heads.instanceColor) heads.instanceColor.needsUpdate = true;
    group.add(stems, heads);
    (group as THREE.Group & { userData: Record<string, unknown> }).userData.flowerMeshes = [stems, heads];
  }
  const flowerMeshes = (group.userData as { flowerMeshes?: THREE.InstancedMesh[] }).flowerMeshes ?? [];

  // ── House exterior: eaves, pilasters, exterior windows with glowing panes ──
  const extGlassMat = new THREE.MeshStandardMaterial({ color: "#CDEBF7", roughness: 0.22, metalness: 0.1, emissive: "#FFD58A", emissiveIntensity: 0 });
  extGlassMat.userData.own = true;
  {
    const ext = new THREE.Group();
    ext.name = "house-exterior";
    group.add(ext);
    // roof line eaves (back + both tall sides)
    ext.add(at(rbox(35.5, 0.2, 0.66, 0.07, "#E7A9C2", { rough: 0.75 }), 1.25, 2.84, -9.06));
    ext.add(at(rbox(35.7, 0.12, 0.3, 0.05, WHITE), 1.25, 2.71, -9.26));
    for (const s of [-1, 1]) {
      const ex = s < 0 ? -16.1 : 18.6;
      ext.add(at(rbox(0.66, 0.2, 9.9, 0.07, "#E7A9C2", { rough: 0.75 }), ex, 2.84, -4.15));
      ext.add(at(rbox(0.3, 0.12, 10.05, 0.05, WHITE), ex + s * 0.14, 2.71, -4.15));
      // corner pilasters
      ext.add(at(rbox(0.36, 2.76, 0.36, 0.055, WHITE), s < 0 ? -16.04 : 18.54, 1.4, -9.04));
      // plinth / baseboard
      ext.add(at(rbox(0.2, 0.26, 9.8, 0.045, "#EFE2D6"), ex + s * 0.02, 0.16, -4.15));
    }
    ext.add(at(rbox(35.3, 0.26, 0.2, 0.045, "#EFE2D6"), 1.25, 0.16, -9.16));

    // exterior window helper: local +z points outward from the wall
    const extWindow = (x: number, y: number, z: number, ry: number, w: number, h: number) => {
      const g = new THREE.Group();
      g.position.set(x, y, z);
      g.rotation.y = ry;
      g.add(at(rbox(w + 0.26, 0.15, 0.22, 0.05, WHITE), 0, h / 2 + 0.06, 0.03));
      g.add(at(rbox(w + 0.4, 0.16, 0.3, 0.055, WHITE), 0, -h / 2 - 0.07, 0.06));
      for (const s of [-1, 1]) g.add(at(rbox(0.14, h + 0.1, 0.22, 0.05, WHITE), s * (w / 2 + 0.03), 0, 0.03));
      const glass = new THREE.Mesh(new THREE.PlaneGeometry(w, h), extGlassMat);
      glass.position.z = 0.08;
      g.add(glass);
      g.add(at(box(0.055, h, 0.06, WHITE), 0, 0, 0.1));
      g.add(at(box(w, 0.055, 0.06, WHITE), 0, 0, 0.1));
      for (const s of [-1, 1]) {
        g.add(at(rbox(0.44, h + 0.08, 0.08, 0.035, "#F4B6C8", { rough: 0.75 }), s * (w / 2 + 0.4), 0, 0.03));
        for (let k = 0; k < 4; k++) {
          g.add(at(box(0.3, 0.045, 0.035, darken("#F4B6C8", 0.12)), s * (w / 2 + 0.4), -h / 2 + 0.24 + k * ((h - 0.32) / 3), 0.075));
        }
      }
      // window flower box
      g.add(at(rbox(w * 0.92, 0.2, 0.32, 0.055, WOOD, { rough: 0.85 }), 0, -h / 2 - 0.29, 0.2));
      g.add(at(rbox(w * 0.86, 0.05, 0.24, 0.02, "#8A6A58"), 0, -h / 2 - 0.185, 0.2));
      const cols = ["#F4A6C0", "#FFF0D5", "#C7B2EC", "#FFFFFF", "#F7D08A"];
      for (let k = 0; k < 7; k++) {
        const fx = -w * 0.39 + (k / 6) * w * 0.78;
        g.add(at(sph(0.11, k % 2 ? "#9ED2AC" : "#B2DEC0", { ws: 8, hs: 6 }), fx, -h / 2 - 0.15, 0.25));
        g.add(at(sph(0.058, cols[k % 5], { ws: 8, hs: 6 }), fx + 0.035, -h / 2 - 0.055 + (k % 2) * 0.05, 0.29));
      }
      ext.add(g);
    };
    extWindow(-11.5, 1.52, -9.15, Math.PI, 1.9, 1.12);
    extWindow(-0.2, 1.52, -9.15, Math.PI, 2.0, 1.12);
    extWindow(10.8, 1.52, -9.15, Math.PI, 1.9, 1.12);
    extWindow(15.6, 1.52, -9.15, Math.PI, 1.2, 1.02);
    extWindow(-16.14, 1.52, -4.2, -Math.PI / 2, 1.7, 1.1);
    extWindow(18.64, 1.52, -4.2, Math.PI / 2, 1.7, 1.1);
    // wall sconces between exterior windows
    for (const [sx, sy] of [[-6.1, 1.95], [5.3, 1.95], [13.3, 1.95]] as [number, number][]) {
      ext.add(at(rbox(0.16, 0.24, 0.08, 0.03, LAMP_POST), sx, sy, -9.16));
      ext.add(at(rbox(0.1, 0.08, 0.26, 0.03, LAMP_POST), sx, sy + 0.04, -9.26));
      const lamp = at(sph(0.15, "#FFF1CF", { rough: 0.3 }), sx, sy - 0.02, -9.34);
      lamp.material = glowMat;
      ext.add(lamp);
      ext.add(at(cone(0.2, 0.16, LAMP_POST, { seg: 6 }), sx, sy + 0.15, -9.34));
    }
  }

  // ── Gate posts: lantern topiaries, climbing roses & planter boxes ──────────
  // Deliberately kept to the sides of the steps so the third-person camera (which
  // normally looks from the garden toward the house) has a clear view of the player.
  {
    const gate = new THREE.Group();
    gate.name = "gate-decor";
    group.add(gate);
    for (const s of [-1, 1]) {
      // lantern sitting on top of the existing gate post (post centre x = ±1.35, z = 7.0)
      gate.add(at(rbox(0.2, 0.05, 0.2, 0.02, LAMP_POST), s * 1.35, 1.68, 7.0));
      gate.add(at(cyl(0.028, 0.028, 0.1, LAMP_POST, { seg: 8 }), s * 1.35, 1.75, 7.0));
      const bulb = at(rbox(0.15, 0.21, 0.15, 0.035, "#FFF1CF", { rough: 0.3 }), s * 1.35, 1.9, 7.0);
      bulb.material = glowMat;
      gate.add(bulb);
      for (const [cx, cz] of [[-1, -1], [-1, 1], [1, -1], [1, 1]] as [number, number][]) {
        gate.add(at(box(0.022, 0.23, 0.022, LAMP_POST), s * 1.35 + cx * 0.08, 1.9, 7.0 + cz * 0.08));
      }
      gate.add(at(cone(0.17, 0.14, LAMP_POST, { seg: 6, rough: 0.55, metal: 0.2 }), s * 1.35, 2.075, 7.0));
      gate.add(at(sph(0.032, "#F4CE7A", { metal: 0.5, rough: 0.35 }), s * 1.35, 2.16, 7.0));

      // climbing roses hugging the outer face of the post
      const roseCols = ["#F4A6C0", "#FFF0D5", "#F8B8CE", "#FFFFFF"];
      for (let i = 0; i < 9; i++) {
        const t = i / 8;
        const a = i * 1.9;
        const rx = s * (1.35 + 0.1 + Math.sin(a) * 0.07 + t * 0.06);
        const rz = 7.0 + Math.cos(a) * 0.13 + 0.04;
        const ry = 0.16 + t * 1.1;
        gate.add(at(sph(0.11 - (i % 2) * 0.02, i % 2 ? "#9ED2AC" : "#B2DEC0", { ws: 8, hs: 6 }), rx, ry, rz));
        if (i % 2 === 0) gate.add(at(sph(0.056, roseCols[(i / 2) % 4], { ws: 8, hs: 6 }), rx + s * 0.07, ry + 0.07, rz + 0.07));
      }

      // low wooden planter box beside each post, filled with pastel blooms
      const boxG = new THREE.Group();
      boxG.position.set(s * 2.35, 0, 7.14);
      gate.add(boxG);
      boxG.add(at(rbox(0.78, 0.26, 0.42, 0.045, WOOD, { rough: 0.85 }), 0, 0.13, 0));
      boxG.add(at(rbox(0.72, 0.05, 0.34, 0.02, "#8A6A58"), 0, 0.255, 0));
      for (let i = 0; i < 5; i++) {
        const fx = -0.28 + i * 0.14;
        boxG.add(at(sph(0.1, i % 2 ? "#9ED2AC" : "#B2DEC0", { ws: 8, hs: 6 }), fx, 0.33, (i % 2) * 0.08 - 0.04));
        boxG.add(at(sph(0.06, ["#F4A6C0", "#FFF0D5", "#C7B2EC", "#FFFFFF", "#F7D08A"][i], { ws: 8, hs: 6 }), fx + 0.03, 0.42 + (i % 2) * 0.03, (i % 2) * 0.08 - 0.04));
      }
    }
  }

  // ── Balcony string lights & heart garland ──────────────────────────────────
  {
    const railLine = (x0: number, x1: number, z: number, count: number, sag: number, y0: number) => {
      for (let i = 0; i < count; i++) {
        const t = (i + 0.5) / count;
        const x = x0 + (x1 - x0) * t;
        const y = y0 - Math.sin(t * Math.PI) * sag + Math.sin(t * Math.PI * 4) * 0.025;
        const b = at(sph(0.06, "#FFF1CF", { basic: true, ws: 6, hs: 5 }), x, y, z);
        b.material = fairyMat;
        group.add(b);
      }
    };
    railLine(-3.85, -1.15, 6.32, 7, 0.13, 1.32);
    railLine(1.15, 3.85, 6.32, 7, 0.13, 1.32);
    for (const [hx, hy, col] of [[-3.38, 1.14, "#F4B6C8"], [-2.14, 1.2, "#E8DDF8"], [2.14, 1.2, "#F7D08A"], [3.38, 1.14, "#A8D8C0"]] as [number, number, string][]) {
      group.add(at(heartMesh(0.16, col, 0.05, { rough: 0.55 }), hx, hy, 6.33));
    }
  }
  // ── Living room built-ins: oval rug, cloud sofa, coffee table, floor lamp ──
  {
    const liv = new THREE.Group();
    liv.name = "living-builtins";
    group.add(liv);

    // oval layered rug (flat, characters walk over it freely) — tucked between sofa & balcony door
    const rug = new THREE.Group();
    rug.position.set(-1.55, 0, 3.25);
    liv.add(rug);
    const rugBase = at(cyl(1, 1, 0.028, "#F6DCE3", { seg: 40, rough: 1 }), 0, 0.052, 0);
    rugBase.scale.set(1.68, 1, 1.12);
    rugBase.receiveShadow = true;
    rug.add(rugBase);
    const rugBorder = at(torus(0.985, 0.032, "#FFF6EC", { ts: 48, rs: 6, rough: 1 }), 0, 0.068, 0, -Math.PI / 2);
    rugBorder.scale.set(1.68, 1.12, 1);
    rug.add(rugBorder);
    const rugInner = at(torus(0.64, 0.028, "#F4B6C8", { ts: 40, rs: 6, rough: 1 }), 0, 0.07, 0, -Math.PI / 2);
    rugInner.scale.set(1.68, 1.12, 1);
    rug.add(rugInner);
    const rugHeart = at(heartMesh(0.8, "#F8CEDC", 0.028, { rough: 1 }), 0, 0.074, 0.02, -Math.PI / 2);
    rug.add(rugHeart);

    // cloud sofa against the south-west partition, facing the room (+x)
    const sofa = new THREE.Group();
    sofa.position.set(-3.46, 0, 3.38);
    sofa.rotation.y = Math.PI / 2;
    liv.add(sofa);
    for (const fx of [-0.98, 0.98]) for (const fz of [-0.3, 0.3]) sofa.add(at(cyl(0.05, 0.042, 0.1, WOOD_DARK, { seg: 8 }), fx, 0.05, fz));
    const sofaBase = at(rbox(2.3, 0.34, 0.84, 0.13, "#FFF6F0", { rough: 0.92 }), 0, 0.25, 0);
    sofaBase.castShadow = true;
    sofa.add(sofaBase);
    sofa.add(at(rbox(2.34, 0.64, 0.3, 0.14, "#FDECE8", { rough: 0.92 }), 0, 0.62, -0.33, -0.1, 0, 0));
    for (const s of [-1, 1]) {
      sofa.add(at(rbox(0.3, 0.58, 0.88, 0.13, "#FBE3E6", { rough: 0.92 }), s * 1.1, 0.43, 0.02));
      sofa.add(at(rbox(0.88, 0.17, 0.64, 0.085, "#F8DCE8", { rough: 0.95 }), s * 0.44, 0.48, 0.07));
      sofa.add(at(rbox(0.84, 0.44, 0.17, 0.085, "#FCEBF0", { rough: 0.95 }), s * 0.44, 0.7, -0.19, -0.17, 0, 0));
    }
    // throw pillows + folded blanket
    const hp = at(heartMesh(0.3, "#F4A6C0", 0.1, { rough: 0.8 }), -0.64, 0.72, 0.06, -0.3, 0.25, 0.2);
    sofa.add(hp);
    const roundPillow = at(sph(0.19, "#DDF0DE", { rough: 0.95 }), 0.6, 0.72, 0.02, -0.2, 0, 0);
    roundPillow.scale.set(1, 1, 0.5);
    sofa.add(roundPillow);
    sofa.add(at(rbox(0.52, 0.07, 0.72, 0.035, "#E8DDF8", { rough: 0.95 }), 0.84, 0.6, 0.02, 0, 0, 0.04));

    // round coffee table with cocoa, books & a tiny vase
    const table = new THREE.Group();
    table.position.set(-1.45, 0, 3.3);
    liv.add(table);
    const top = at(cyl(0.55, 0.55, 0.07, "#EBD3B8", { seg: 28, rough: 0.7 }), 0, 0.45, 0);
    top.castShadow = true;
    table.add(top);
    table.add(at(torus(0.55, 0.035, "#DCB995", { ts: 32, rough: 0.7 }), 0, 0.45, 0, Math.PI / 2));
    table.add(at(cyl(0.33, 0.33, 0.035, "#EBD3B8", { seg: 22, rough: 0.75 }), 0, 0.17, 0));
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + 0.5;
      table.add(at(cyl(0.04, 0.05, 0.44, WOOD_DARK, { seg: 8 }), Math.cos(a) * 0.36, 0.24, Math.sin(a) * 0.36, Math.sin(a) * 0.14, 0, -Math.cos(a) * 0.14));
    }
    // mug of hot cocoa
    table.add(at(cyl(0.075, 0.062, 0.13, "#FFF6EC", { seg: 14, rough: 0.4 }), 0.2, 0.555, 0.14));
    table.add(at(cyl(0.064, 0.064, 0.02, "#8A5A3C", { seg: 14, rough: 0.5 }), 0.2, 0.61, 0.14));
    table.add(at(torus(0.045, 0.016, "#FFF6EC", { ts: 12, rough: 0.4 }), 0.285, 0.56, 0.14, 0, 0, 0.2));
    // book stack
    table.add(at(rbox(0.3, 0.045, 0.22, 0.015, "#E8DDF8", { rough: 0.8 }), -0.14, 0.51, 0.16, 0, 0.3, 0));
    table.add(at(rbox(0.27, 0.04, 0.2, 0.015, "#F8DCE8", { rough: 0.8 }), -0.13, 0.552, 0.15, 0, 0.05, 0));
    table.add(at(heartMesh(0.1, "#FFFFFF", 0.025), -0.13, 0.575, 0.15, -Math.PI / 2, 0, 0.05));
    // tiny vase with daisies
    table.add(at(cyl(0.055, 0.075, 0.16, "#DDF0DE", { seg: 14, rough: 0.5 }), -0.22, 0.565, -0.16));
    for (const [fx, fz, fc] of [[-0.25, -0.17, "#FFFFFF"], [-0.16, -0.12, "#F7D08A"], [-0.21, -0.22, "#F4A6C0"]] as [number, number, string][]) {
      table.add(at(cyl(0.011, 0.011, 0.2, "#7FBD92", { seg: 5 }), fx, 0.71, fz, (fz + 0.16) * 1.6, 0, (fx + 0.22) * 2.2));
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        table.add(at(sph(0.034, fc, { ws: 6, hs: 4 }), fx + Math.cos(a) * 0.04, 0.81 + Math.sin((fx + fz) * 5) * 0.02, fz + Math.sin(a) * 0.04));
      }
      table.add(at(sph(0.026, "#F7C948", { ws: 6, hs: 4 }), fx, 0.815, fz));
    }

    // floor lamp with glowing shade, next to the sofa arm
    const lamp = new THREE.Group();
    lamp.position.set(-2.45, 0, 4.16);
    liv.add(lamp);
    lamp.add(at(cyl(0.24, 0.28, 0.06, "#FFF6EC", { seg: 20, rough: 0.7 }), 0, 0.06, 0));
    lamp.add(at(cyl(0.032, 0.042, 1.62, "#E8C9A8", { seg: 10, metal: 0.2, rough: 0.5 }), 0, 0.88, 0));
    const shade = at(new THREE.Mesh(new THREE.ConeGeometry(0.36, 0.46, 22, 1, true), mat("#FFF1DC", { rough: 0.85, side: THREE.DoubleSide })), 0, 1.88, 0);
    lamp.add(shade);
    lamp.add(at(torus(0.35, 0.028, "#F4B6C8", { ts: 24, rough: 0.6 }), 0, 1.66, 0, Math.PI / 2));
    const lampGlow = at(sph(0.14, "#FFF1CF", { rough: 0.3 }), 0, 1.72, 0);
    lampGlow.material = glowMat;
    lamp.add(lampGlow);

    // framed pastel art on the right living wall
    const artCols = [["#F8DCE8", "#F4A6C0"], ["#E8DDF8", "#C7B2EC"]];
    artCols.forEach(([bg, fg], i) => {
      const fr = new THREE.Group();
      fr.position.set(3.88, 0.96, 2.95 + i * 0.72);
      fr.rotation.y = -Math.PI / 2;
      fr.add(at(rbox(0.58, 0.5, 0.06, 0.04, WHITE), 0, 0, 0));
      fr.add(at(box(0.45, 0.37, 0.02, bg), 0, 0, 0.032));
      fr.add(at(i === 0 ? heartMesh(0.26, fg, 0.04) : starMesh(0.27, fg, 0.04), 0, 0, 0.05));
      liv.add(fr);
    });
  }

  // ── Bedroom built-ins: oval rug, wall photos, stars & fairy lights ─────────
  {
    const bedG = new THREE.Group();
    bedG.name = "bedroom-builtins";
    group.add(bedG);
    const rug = new THREE.Group();
    rug.position.set(-8.0, 0, -4.95);
    bedG.add(rug);
    const base = at(cyl(1, 1, 0.028, "#EFE3FA", { seg: 36, rough: 1 }), 0, 0.052, 0);
    base.scale.set(1.62, 1, 1.14);
    base.receiveShadow = true;
    rug.add(base);
    const ring = at(torus(0.985, 0.03, "#FFFFFF", { ts: 44, rs: 6, rough: 1 }), 0, 0.068, 0, -Math.PI / 2);
    ring.scale.set(1.62, 1.14, 1);
    rug.add(ring);
    const inner = at(torus(0.64, 0.026, "#D9C8F2", { ts: 36, rs: 6, rough: 1 }), 0, 0.07, 0, -Math.PI / 2);
    inner.scale.set(1.62, 1.14, 1);
    rug.add(inner);

    // couple photo frames above the nightstand
    const frame = (fx: number, fy: number, fz: number, w: number, h: number, col: string, kind: "heart" | "star") => {
      bedG.add(at(rbox(w, h, 0.06, 0.04, WHITE), fx, fy, fz));
      bedG.add(at(box(w - 0.12, h - 0.12, 0.02, "#FBEAF0"), fx, fy, fz + 0.032));
      bedG.add(at(kind === "heart" ? heartMesh(Math.min(w, h) * 0.56, col, 0.035) : starMesh(Math.min(w, h) * 0.58, col, 0.035), fx, fy, fz + 0.055));
    };
    frame(-6.82, 2.02, -8.84, 0.6, 0.5, "#F4A6C0", "heart");
    frame(-6.12, 2.1, -8.84, 0.46, 0.42, "#C7B2EC", "star");
    // romantic wall decor above the bed
    bedG.add(at(heartMesh(0.36, "#F4B6C8", 0.08, { rough: 0.6 }), -8.6, 2.28, -8.84));
    for (const [sx, sy, ss, sr] of [[-9.5, 2.12, 0.2, 0.3], [-7.75, 2.36, 0.17, -0.35], [-9.15, 2.46, 0.14, 0.5], [-7.85, 1.98, 0.15, -0.15]] as [number, number, number, number][]) {
      bedG.add(at(starMesh(ss, "#FFE6A8", 0.04, { rough: 0.5 }), sx, sy, -8.84, 0, 0, sr));
    }
    // fairy light string above the bed (kept clear of the bedroom window curtain)
    for (let i = 0; i < 11; i++) {
      const t = (i + 0.5) / 11;
      const b = at(sph(0.055, "#FFF1CF", { basic: true, ws: 6, hs: 5 }), -10.0 + t * 3.4, 2.58 - Math.sin(t * Math.PI) * 0.26, -8.8);
      b.material = fairyMat;
      bedG.add(b);
    }
  }

  // ── Kitchen shelves, plates & herbs; memory-room string lights ─────────────
  {
    const kt = new THREE.Group();
    kt.name = "kitchen-builtins";
    group.add(kt);
    // pantry shelf between counter and fridge
    const shelf = new THREE.Group();
    shelf.position.set(9.02, 1.72, -8.84);
    kt.add(shelf);
    shelf.add(at(rbox(0.95, 0.06, 0.3, 0.025, WOOD, { rough: 0.8 }), 0, 0, 0.08));
    for (const s of [-1, 1]) shelf.add(at(rbox(0.055, 0.18, 0.24, 0.02, WOOD_DARK), s * 0.34, -0.11, 0.03));
    const jars: [number, number, number, string][] = [[-0.3, 0.075, 0.24, "#F7D08A"], [-0.06, 0.085, 0.28, "#F4A6C0"], [0.19, 0.07, 0.22, "#DDF0DE"], [0.38, 0.06, 0.18, "#C7D9F5"]];
    for (const [jx, jr, jh, jc] of jars) {
      shelf.add(at(cyl(jr, jr, jh, jc, { seg: 14, rough: 0.35, transparent: true, opacity: 0.92 }), jx, 0.03 + jh / 2, 0.09));
      shelf.add(at(cyl(jr + 0.012, jr + 0.012, 0.045, jc, { seg: 14, rough: 0.35, transparent: true, opacity: 0.9 }), jx, 0.03 + jh * 0.42, 0.09));
      shelf.add(at(cyl(jr * 0.94, jr * 0.9, 0.04, WOOD, { seg: 12, rough: 0.6 }), jx, 0.05 + jh, 0.09));
    }
    // plate rack & herb pots on the wall between windows
    const rack = new THREE.Group();
    rack.position.set(13.3, 1.84, -8.84);
    kt.add(rack);
    rack.add(at(rbox(1.95, 0.07, 0.32, 0.03, "#FFF6EC", { rough: 0.8 }), 0, 0, 0.1));
    for (const s of [-1, 1]) rack.add(at(rbox(0.06, 0.2, 0.28, 0.025, "#EBD8C2"), s * 0.78, -0.12, 0.04));
    const plateCols = ["#FFFFFF", "#F8DCE8", "#DDF0DE", "#FFF0D5"];
    plateCols.forEach((pc, i) => {
      const px = -0.8 + i * 0.3;
      const plate = at(cyl(0.19 - i * 0.012, 0.19 - i * 0.012, 0.025, pc, { seg: 22, rough: 0.45 }), px, 0.25 - i * 0.01, 0.05 + i * 0.025, 1.42, 0, 0);
      rack.add(plate);
      const rim = at(torus(0.13, 0.022, darken(pc, 0.12), { ts: 20, rough: 0.5 }), px, 0.25 - i * 0.01, 0.07 + i * 0.025, 1.42, 0, 0);
      rack.add(rim);
    });
    const pots: [number, number, string][] = [[0.52, 0.16, "#DDA089"], [0.92, 0.14, "#F4B6C8"], [0.74, 0.11, "#FFFFFF"]];
    for (const [px, pr, pc] of pots) {
      rack.add(at(cyl(pr, pr * 0.78, 0.2, pc, { seg: 14, rough: 0.8 }), px, 0.14, 0.1));
      rack.add(at(torus(pr + 0.005, 0.022, lighten(pc, 0.18), { ts: 16 }), px, 0.25, 0.1, Math.PI / 2));
      for (let k = 0; k < 4; k++) {
        const a = k * 1.6 + px * 3;
        rack.add(at(sph(0.075, k % 2 ? "#8FC7A4" : "#A8D8B9", { ws: 8, hs: 6 }), px + Math.cos(a) * 0.07, 0.34 + (k % 2) * 0.06, 0.1 + Math.sin(a) * 0.05));
      }
      rack.add(at(sph(0.036, "#FFE08C", { ws: 8, hs: 6 }), px + 0.06, 0.42, 0.14));
      rack.add(at(sph(0.032, "#FFF6EC", { ws: 8, hs: 6 }), px - 0.07, 0.38, 0.15));
    }
    // memory room string lights draped along the low cut-away front wall
    for (let i = 0; i < 16; i++) {
      const t = (i + 0.5) / 16;
      const x = 5.2 + t * 13.0;
      const seg = (t * 4) % 1;
      const y = 0.68 - Math.sin(seg * Math.PI) * 0.17;
      const b = at(sph(0.055, "#FFF1CF", { basic: true, ws: 6, hs: 5 }), x, y, 4.4);
      b.material = fairyMat;
      kt.add(b);
    }
  }

  // ── Fireflies (night only, pooled InstancedMesh) ───────────────────────────
  const FIREFLY_COUNT = 22;
  const fireflyGeo = new THREE.IcosahedronGeometry(0.05, 0);
  const fireflyMat = new THREE.MeshBasicMaterial({ color: "#FFF3A6", transparent: true, opacity: 0, depthWrite: false });
  fireflyMat.userData.own = true;
  const fireflies = new THREE.InstancedMesh(fireflyGeo, fireflyMat, FIREFLY_COUNT);
  fireflies.frustumCulled = false;
  fireflies.visible = false;
  fireflies.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const fireflySeed: { x: number; z: number; y: number; a: number; b: number; c: number }[] = [];
  for (let i = 0; i < FIREFLY_COUNT; i++) {
    fireflySeed.push({
      x: -17 + rng() * 34,
      z: 7 + rng() * 11.5,
      y: 0.5 + rng() * 1.4,
      a: rng() * Math.PI * 2,
      b: 0.4 + rng() * 0.7,
      c: 0.2 + rng() * 0.4,
    });
  }
  group.add(fireflies);

  // ── Runtime state / animation ──────────────────────────────────────────────
  const grassMax = grass.count;
  const flowerMax = flowerMeshes.length ? flowerMeshes[0].count : 0;
  const applyQualityCounts = () => {
    const f = quality === "low" ? 0.28 : quality === "medium" ? 0.6 : 1;
    grass.count = Math.max(1, Math.floor(grassMax * f));
    for (const m of flowerMeshes) m.count = Math.max(1, Math.floor(flowerMax * f));
  };
  applyQualityCounts();

  const cFairy = new THREE.Color();
  const dummyFF = new THREE.Object3D();

  return {
    group,
    setNight: (n, d) => {
      nightNow = clampNum(n, 0, 1);
      duskNow = clampNum(d, 0, 1);
    },
    setQuality: (q) => {
      quality = q;
      applyQualityCounts();
    },
    update: (dt: number, time: number) => {
      const warm = Math.min(1, nightNow + duskNow * 0.75);
      glowMat.emissiveIntensity = 0.15 + warm * 2.4;
      fairyMat.color.copy(fairyDim).lerp(fairyBright, warm);
      extGlassMat.emissiveIntensity = 0.06 + nightNow * 0.95 + duskNow * 0.22;
      for (const l of pointLights) {
        l.visible = quality !== "low" && warm > 0.12;
        l.intensity = warm * (quality === "high" ? 5.0 : 3.6);
      }
      for (const u of windUniforms) u.value = time;
      pinwheel.rotation.z = -time * 1.35 - Math.sin(time * 0.7) * 0.35;
      if (nightNow > 0.06) {
        fireflies.visible = true;
        fireflyMat.opacity = nightNow * 0.8;
        for (let i = 0; i < FIREFLY_COUNT; i++) {
          const s = fireflySeed[i];
          const fx = s.x + Math.sin(time * s.b + s.a) * 1.3 + Math.sin(time * 0.7 + s.a * 2) * 0.4;
          const fz = s.z + Math.cos(time * s.b * 0.8 + s.a) * 1.1;
          const fy = s.y + Math.sin(time * s.c * 2.1 + s.a * 3) * 0.3;
          const blink = 0.55 + 0.45 * Math.sin(time * 2.4 + s.a * 5);
          dummyFF.position.set(fx, fy, fz);
          dummyFF.scale.setScalar(0.6 + blink * 0.7);
          dummyFF.updateMatrix();
          fireflies.setMatrixAt(i, dummyFF.matrix);
        }
        fireflies.instanceMatrix.needsUpdate = true;
      } else {
        fireflies.visible = false;
      }
      void dt;
    },
    dispose: () => {
      disposeTree(group);
      parent.remove(group);
    },
  };
}

function clampNum(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}
