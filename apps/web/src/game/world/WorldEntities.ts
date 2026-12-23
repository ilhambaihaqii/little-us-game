import * as THREE from "three";
import type { CharacterAnimation, Gift, GiftCustomization, Memory, MemoryObjectType } from "@little-us/types";
import { FURNITURE_BY_ID, GIFT_CATALOG, MEMORY_OBJECT_MAP, clampToWorld, defaultGiftCustomization } from "@little-us/shared";
import { mediaUrl } from "../../services/api";
import type { ClientWorldSnapshot, PlayerSnap } from "../../stores/worldStore";
import { disposeTree, loadPhotoTexture, makeLabelSprite, setShadows } from "../utils";
import { equippedFromJson, lookFromJson, type CharacterRig } from "../characters/CharacterRig";
import { createCharacterRigForLook } from "../characters/HunyuanCharacterRig";
import { createPetRig, type PetRig } from "../pets/PetRig";
import { createFurnitureModel } from "../furniture/FurnitureModels";
import { createGiftModel } from "../gifts/GiftModels";
import { createMemoryObjectModel } from "../memories/MemoryObjectModels";

export interface LocalPose {
  x: number;
  z: number;
  rot: number;
  anim: CharacterAnimation;
  /** Ground speed (world units/s) driving stride phase so feet don't slide. */
  speed?: number;
  /** Turn rate (rad/s) for lean and hair sway. */
  turn?: number;
}

export interface EntityContext {
  snapshot: ClientWorldSnapshot;
  localUserId: string;
  gifts: Record<string, Gift>;
  memories: Record<string, Memory>;
}

export interface RingTarget {
  x: number;
  y: number;
  z: number;
  radius: number;
}

export interface DragResult {
  kind: "furniture" | "memoryObject";
  id: string;
  x: number;
  z: number;
}

interface PlayerEnt {
  userId: string;
  local: boolean;
  root: THREE.Group;
  rig: CharacterRig;
  sig: string;
  tx: number;
  tz: number;
  trot: number;
  tanim: CharacterAnimation;
  faceDir: number;
  speed: number;
  turn: number;
}

interface PetEnt {
  id: string;
  root: THREE.Group;
  rig: PetRig;
  sig: string;
  tx: number;
  tz: number;
  x: number;
  z: number;
  rot: number;
  moving: boolean;
}

interface FurnEnt {
  id: string;
  root: THREE.Group;
  sig: string;
  x: number;
  z: number;
  y: number;
  size: number;
}

interface GiftEnt {
  id: string;
  root: THREE.Group;
  sig: string;
  x: number;
  z: number;
}

interface MemEnt {
  id: string;
  root: THREE.Group;
  sig: string;
  x: number;
  z: number;
  y: number;
  zone: string;
}

interface Guard {
  x: number;
  z: number;
  until: number;
}

const HELD = new Set(["hug", "hold_hands", "dance", "sit", "kiss"]);
const PET_LABEL_Y: Record<string, number> = { cat: 1.25, dog: 1.5, rabbit: 1.5 };
const MEM_TOP: Record<MemoryObjectType, number> = {
  tree: 3.95,
  fountain: 2.2,
  flower: 1.35,
  bench: 1.6,
  mailbox: 2.1,
  monument: 2.85,
  photo_frame: 1.7,
};

function lerpAngle(a: number, b: number, t: number): number {
  let d = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
}

function firstImageUrl(assets: { mimeType: string; url: string }[] | undefined): string | null {
  if (!assets) return null;
  const img = assets.find((a) => /^image\//i.test(a.mimeType));
  return img ? mediaUrl(img.url) : null;
}

function customKey(c: Partial<GiftCustomization> | undefined): string {
  return [c?.color ?? "", c?.accessory ?? "", c?.ribbonColor ?? "", c?.charm ?? "", c?.engraving ?? "", c?.scale ?? 1].join("|");
}

export class EntityManager {
  pickRoots: THREE.Object3D[] = [];

  private scene: THREE.Scene;
  private players = new Map<string, PlayerEnt>();
  private pets = new Map<string, PetEnt>();
  private furniture = new Map<string, FurnEnt>();
  private gifts = new Map<string, GiftEnt>();
  private memObjects = new Map<string, MemEnt>();
  private guards = new Map<string, Guard>();
  private drag: { key: string; kind: "furniture" | "memoryObject"; id: string; root: THREE.Group; x0: number; z0: number; y0: number } | null = null;
  private localUserId: string | null = null;
  private localSnap: PlayerSnap | null = null;

  constructor(scene: THREE.Scene) {
    this.scene = scene;
  }

  // ── Sync from server snapshot ─────────────────────────────────────────────
  sync(ctx: EntityContext): void {
    const snap = ctx.snapshot;

    // Players
    this.localUserId = ctx.localUserId;
    const lp = snap.players[ctx.localUserId] ?? null;
    this.localSnap = lp;
    const seenP = new Set<string>();
    if (lp) {
      seenP.add("__local__");
      const sig = `${lp.lookJson}|${lp.equipmentJson}|${lp.name}`;
      let ent = this.players.get("__local__");
      if (ent && (!ent.local || ent.sig !== sig || ent.userId !== lp.userId)) {
        this.removePlayer("__local__");
        ent = undefined;
      }
      if (!ent) {
        ent = this.buildPlayer(lp.userId, lp, true, { tx: lp.x, tz: lp.z, trot: lp.rotation, tanim: lp.animation });
        ent.local = true;
        this.players.set("__local__", ent);
      }
      ent.tanim = lp.animation;
    }
    for (const [uid, p] of Object.entries(snap.players)) {
      if (uid === ctx.localUserId) continue; // local player entity is simulated on this client
      seenP.add(uid);
      const sig = `${p.lookJson}|${p.equipmentJson}|${p.name}`;
      let ent = this.players.get(uid);
      if (ent && ent.sig !== sig) {
        const keep = { tx: ent.tx, tz: ent.tz, trot: ent.trot, tanim: ent.tanim };
        this.removePlayer(uid);
        ent = this.buildPlayer(uid, p, false, keep);
        this.players.set(uid, ent);
      } else if (!ent) {
        ent = this.buildPlayer(uid, p, false, { tx: p.x, tz: p.z, trot: p.rotation, tanim: p.animation });
        this.players.set(uid, ent);
      }
      ent.tx = p.x;
      ent.tz = p.z;
      ent.trot = p.rotation;
      const held = HELD.has(p.interaction);
      ent.tanim = held ? (p.animation as CharacterAnimation) : p.animation;
      ent.root.visible = p.online;
    }
    for (const uid of [...this.players.keys()]) {
      if (!seenP.has(uid)) this.removePlayer(uid);
    }

    // Pets
    const seenPet = new Set<string>();
    for (const p of Object.values(snap.pets)) {
      seenPet.add(p.id);
      const sig = `${p.species}|${p.color}|${p.accessory}|${p.name}`;
      let ent = this.pets.get(p.id);
      if (ent && ent.sig !== sig) {
        const keep = { x: ent.x, z: ent.z, tx: ent.tx, tz: ent.tz, rot: ent.rot };
        this.removePet(p.id);
        ent = this.buildPet(p, keep);
        this.pets.set(p.id, ent);
      } else if (!ent) {
        ent = this.buildPet(p, { x: p.x, z: p.z, tx: p.x, tz: p.z, rot: 0 });
        this.pets.set(p.id, ent);
      }
      ent.tx = p.x;
      ent.tz = p.z;
      ent.root.userData.excited = Boolean(p.lastInteractionAt && Date.now() - Date.parse(p.lastInteractionAt) < 6500);
    }
    for (const id of [...this.pets.keys()]) {
      if (!seenPet.has(id)) this.removePet(id);
    }

    // Furniture (placed only)
    const seenF = new Set<string>();
    for (const f of Object.values(snap.furniture)) {
      if (!f.placed) continue;
      const cat = FURNITURE_BY_ID[f.catalogId];
      if (!cat) continue;
      seenF.add(f.id);
      const key = `f:${f.id}`;
      const sig = `${cat.modelType}|${f.color}`;
      let ent = this.furniture.get(f.id);
      if (ent && ent.sig !== sig) {
        this.removeFurniture(f.id);
        ent = undefined;
      }
      if (!ent) {
        const root = createFurnitureModel(cat.modelType, f.color);
        setShadows(root, true, true);
        root.userData.pickKind = "furniture";
        root.userData.pickId = f.id;
        root.position.set(f.x, f.y, f.z);
        root.rotation.y = f.rotation;
        this.scene.add(root);
        ent = { id: f.id, root, sig, x: f.x, z: f.z, y: f.y, size: cat.size || 1 };
        this.furniture.set(f.id, ent);
      }
      const g = this.guards.get(key);
      let x = f.x;
      let z = f.z;
      if (g) {
        if (Math.hypot(f.x - g.x, f.z - g.z) < 0.06 || performance.now() > g.until) this.guards.delete(key);
        else {
          x = g.x;
          z = g.z;
        }
      }
      if (this.drag && this.drag.key === key) continue;
      ent.x = x;
      ent.z = z;
      ent.y = f.y;
      ent.root.position.set(x, f.y, z);
      ent.root.rotation.y = f.rotation;
    }
    for (const id of [...this.furniture.keys()]) {
      if (!seenF.has(id)) this.removeFurniture(id);
    }

    // Gift placements
    const seenG = new Set<string>();
    for (const pl of Object.values(snap.giftPlacements)) {
      const gift = ctx.gifts[pl.giftId];
      if (!gift) continue;
      seenG.add(pl.id);
      const cat = GIFT_CATALOG[gift.catalogId];
      const modelType = gift.modelType ?? cat?.modelType ?? "gift_box";
      const custom: Partial<GiftCustomization> = gift.customization ?? defaultGiftCustomization(gift.catalogId);
      const photoUrl = firstImageUrl(gift.assets as any);
      const sig = `${gift.id}|${modelType}|${customKey(custom)}|${photoUrl ?? ""}`;
      let ent = this.gifts.get(pl.id);
      if (ent && ent.sig !== sig) {
        this.scene.remove(ent.root);
        disposeTree(ent.root);
        this.gifts.delete(pl.id);
        ent = undefined;
      }
      if (!ent) {
        const tex = loadPhotoTexture(photoUrl);
        const root = createGiftModel(modelType as any, custom, { photoTexture: tex, placeholderEmoji: "🎁" });
        setShadows(root, true, true);
        root.userData.pickKind = "gift";
        root.userData.pickId = pl.id;
        this.scene.add(root);
        ent = { id: pl.id, root, sig, x: pl.x, z: pl.z };
        this.gifts.set(pl.id, ent);
      }
      ent.x = pl.x;
      ent.z = pl.z;
      ent.root.position.set(pl.x, pl.y, pl.z);
      ent.root.rotation.y = pl.rotation;
    }
    for (const id of [...this.gifts.keys()]) {
      if (!seenG.has(id)) {
        const ent = this.gifts.get(id)!;
        this.scene.remove(ent.root);
        disposeTree(ent.root);
        this.gifts.delete(id);
      }
    }

    // Memory objects
    const seenM = new Set<string>();
    for (const o of Object.values(snap.memoryObjects)) {
      seenM.add(o.id);
      const key = `m:${o.id}`;
      const memory = ctx.memories[o.memoryId];
      const photoUrl = firstImageUrl(memory?.assets as any);
      const emoji = MEMORY_OBJECT_MAP[o.objectType]?.emoji ?? "💗";
      const labelText = (o.label || memory?.title || "").trim();
      const sig = `${o.objectType}|${photoUrl ?? ""}|${emoji}|${labelText}`;
      let ent = this.memObjects.get(o.id);
      if (ent && ent.sig !== sig) {
        this.scene.remove(ent.root);
        disposeTree(ent.root);
        this.memObjects.delete(o.id);
        ent = undefined;
      }
      if (!ent) {
        const tex = loadPhotoTexture(photoUrl);
        const root = createMemoryObjectModel(o.objectType as MemoryObjectType, { photoTexture: tex, emoji });
        setShadows(root, true, true);
        root.scale.setScalar(o.scale || 1);
        if (labelText) {
          const sp = makeLabelSprite(labelText, { fontSize: 38, worldHeight: 0.4, bg: "rgba(255,255,255,0.86)", border: "#F4B6C8", color: "#6B4F5E" });
          sp.position.set(0, (MEM_TOP[o.objectType] ?? 3) / Math.max(0.6, o.scale || 1), 0);
          root.add(sp);
        }
        root.userData.pickKind = "memoryObject";
        root.userData.pickId = o.id;
        root.position.set(o.x, o.y, o.z);
        root.rotation.y = o.rotation;
        this.scene.add(root);
        ent = { id: o.id, root, sig, x: o.x, z: o.z, y: o.y, zone: o.zone };
        this.memObjects.set(o.id, ent);
      } else {
        if (ent.root.scale.x !== (o.scale || 1)) ent.root.scale.setScalar(o.scale || 1);
        ent.root.rotation.y = o.rotation;
      }
      const g = this.guards.get(key);
      let x = o.x;
      let z = o.z;
      if (g) {
        if (Math.hypot(o.x - g.x, o.z - g.z) < 0.06 || performance.now() > g.until) this.guards.delete(key);
        else {
          x = g.x;
          z = g.z;
        }
      }
      if (this.drag && this.drag.key === key) continue;
      ent.x = x;
      ent.z = z;
      ent.y = o.y;
      ent.zone = o.zone;
      ent.root.position.set(x, o.y, z);
    }
    for (const id of [...this.memObjects.keys()]) {
      if (!seenM.has(id)) {
        const ent = this.memObjects.get(id)!;
        this.scene.remove(ent.root);
        disposeTree(ent.root);
        this.memObjects.delete(id);
      }
    }

    this.refreshPickables();
  }

  private refreshPickables(): void {
    const roots: THREE.Object3D[] = [];
    for (const p of this.players.values()) roots.push(p.root);
    for (const p of this.pets.values()) roots.push(p.root);
    for (const f of this.furniture.values()) roots.push(f.root);
    for (const g of this.gifts.values()) roots.push(g.root);
    for (const m of this.memObjects.values()) roots.push(m.root);
    this.pickRoots = roots;
  }

  // ── Builders ──────────────────────────────────────────────────────────────
  private buildPlayer(
    userId: string,
    p: PlayerSnap,
    local: boolean,
    keep: { tx: number; tz: number; trot: number; tanim: CharacterAnimation },
  ): PlayerEnt {
    const rig = createCharacterRigForLook(lookFromJson(p.lookJson), equippedFromJson(p.equipmentJson));
    const root = rig.root;
    const label = makeLabelSprite(p.name, {
      fontSize: 42,
      worldHeight: 0.38,
      bg: local ? "rgba(255,240,213,0.94)" : "rgba(255,255,255,0.94)",
      border: local ? "#F7D08A" : "#F4B6C8",
      color: "#6B4F5E",
    });
    label.position.set(0, rig.height + 0.82, 0);
    root.add(label);
    root.userData.pickKind = local ? "self" : "partner";
    root.userData.pickId = userId;
    root.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).castShadow = true;
    });
    root.position.set(keep.tx, 0, keep.tz);
    root.rotation.y = keep.trot;
    this.scene.add(root);
    return { userId, local, root, rig, sig: `${p.lookJson}|${p.equipmentJson}|${p.name}`, tx: keep.tx, tz: keep.tz, trot: keep.trot, tanim: keep.tanim, faceDir: keep.trot, speed: 0, turn: 0 };
  }

  private removePlayer(userId: string): void {
    const ent = this.players.get(userId);
    if (!ent) return;
    this.scene.remove(ent.root);
    ent.rig.dispose();
    this.players.delete(userId);
  }

  private buildPet(
    p: { id: string; species: "cat" | "dog" | "rabbit"; color: string; accessory: any; name: string },
    pos: { x: number; z: number; tx: number; tz: number; rot: number },
  ): PetEnt {
    const rig = createPetRig({ species: p.species, color: p.color, accessory: p.accessory });
    const root = rig.root;
    root.add(
      makeLabelSprite(p.name, {
        fontSize: 40,
        worldHeight: 0.34,
        bg: "rgba(255,255,255,0.9)",
        border: "#A8D8C0",
        color: "#5E6B5A",
      }),
    );
    const label = root.children[root.children.length - 1];
    label.position.set(0, PET_LABEL_Y[p.species] ?? 1.3, 0);
    root.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).castShadow = true;
    });
    root.userData.pickKind = "pet";
    root.userData.pickId = p.id;
    root.position.set(pos.x, 0, pos.z);
    root.rotation.y = pos.rot;
    this.scene.add(root);
    return { id: p.id, root, rig, sig: `${p.species}|${p.color}|${p.accessory}|${p.name}`, tx: pos.tx, tz: pos.tz, x: pos.x, z: pos.z, rot: pos.rot, moving: false };
  }

  private removePet(id: string): void {
    const ent = this.pets.get(id);
    if (!ent) return;
    this.scene.remove(ent.root);
    ent.rig.dispose();
    this.pets.delete(id);
  }

  private removeFurniture(id: string): void {
    const ent = this.furniture.get(id);
    if (!ent) return;
    this.scene.remove(ent.root);
    disposeTree(ent.root);
    this.furniture.delete(id);
  }

  // ── Frame update ──────────────────────────────────────────────────────────
  /**
   * Called every frame. `local` is the locally simulated pose of the user's own character
   * (null when the local player is not in the snapshot yet).
   */
  update(dt: number, time: number, local: (LocalPose & { visible: boolean }) | null): void {
    // Local player — WorldScene owns the pose.
    const localEnt = this.players.get("__local__");
    if (localEnt) {
      if (local) {
        localEnt.root.visible = local.visible;
        localEnt.root.position.set(local.x, 0, local.z);
        localEnt.root.rotation.y = local.rot;
        localEnt.rig.update(local.anim, time, dt, local.speed ?? 0, local.turn ?? 0);
      } else {
        localEnt.root.visible = false;
      }
    }

    // Remote players
    const kRot = 1 - Math.exp(-dt * 12);
    for (const [uid, ent] of this.players) {
      if (uid === "__local__") continue;
      const k = 1 - Math.exp(-dt * 11);
      const px = ent.root.position.x;
      const pz = ent.root.position.z;
      const prot = ent.root.rotation.y;
      ent.root.position.x += (ent.tx - px) * k;
      ent.root.position.z += (ent.tz - pz) * k;
      ent.root.position.y = 0;
      ent.root.rotation.y = lerpAngle(prot, ent.trot, kRot);
      const safeDt = Math.max(0.001, dt);
      let dr = ent.root.rotation.y - prot;
      while (dr > Math.PI) dr -= Math.PI * 2;
      while (dr < -Math.PI) dr += Math.PI * 2;
      const ks = 1 - Math.exp(-dt * 9);
      ent.speed += (Math.hypot(ent.root.position.x - px, ent.root.position.z - pz) / safeDt - ent.speed) * ks;
      ent.turn += (dr / safeDt - ent.turn) * ks;
      ent.rig.update(ent.tanim, time, dt, ent.speed, ent.turn);
    }

    // Pets
    for (const ent of this.pets.values()) {
      const dx = ent.tx - ent.x;
      const dz = ent.tz - ent.z;
      const dist = Math.hypot(dx, dz);
      const k = 1 - Math.exp(-dt * 5);
      ent.x += dx * k;
      ent.z += dz * k;
      const moving = dist > 0.08;
      if (moving) {
        ent.rot = lerpAngle(ent.rot, Math.atan2(dx, dz), 1 - Math.exp(-dt * 9));
      }
      ent.moving = moving;
      ent.root.position.set(ent.x, 0, ent.z);
      ent.root.rotation.y = ent.rot;
      const excited = Boolean(ent.root.userData.excited);
      ent.rig.update(time + ent.id.length, dt, moving, excited);
    }
  }

  /** Has the local player been initialised from the snapshot? */
  get hasLocal(): boolean {
    return this.localSnap !== null;
  }

  getLocalServerPose(): { x: number; z: number; rotation: number; animation: CharacterAnimation; interaction: string; followingId: string } | null {
    const p = this.localSnap;
    if (!p) return null;
    return { x: p.x, z: p.z, rotation: p.rotation, animation: p.animation, interaction: p.interaction, followingId: p.followingId };
  }

  // ── Selection / anchors ───────────────────────────────────────────────────
  getPlayerAnchor(userId: string): THREE.Vector3 | null {
    const key = userId === this.localUserId ? "__local__" : userId;
    const ent = this.players.get(key);
    if (!ent) return null;
    return new THREE.Vector3(ent.root.position.x, ent.root.position.y + 3.1, ent.root.position.z);
  }

  getRingTarget(kind: string, id: string): RingTarget | null {
    if (kind === "partner") {
      const ent = this.players.get(id);
      if (!ent || !ent.root.visible) return null;
      return { x: ent.root.position.x, y: 0.1, z: ent.root.position.z, radius: 0.88 };
    }
    if (kind === "pet") {
      const ent = this.pets.get(id);
      if (!ent) return null;
      return { x: ent.root.position.x, y: 0.1, z: ent.root.position.z, radius: 0.78 };
    }
    if (kind === "furniture") {
      const ent = this.furniture.get(id);
      if (!ent) return null;
      return { x: ent.root.position.x, y: ent.root.position.y + 0.1, z: ent.root.position.z, radius: 0.95 * Math.max(0.85, ent.size) + 0.2 };
    }
    if (kind === "gift") {
      const ent = this.gifts.get(id);
      if (!ent) return null;
      return { x: ent.root.position.x, y: ent.root.position.y + 0.1, z: ent.root.position.z, radius: 0.8 };
    }
    if (kind === "memoryObject") {
      const ent = this.memObjects.get(id);
      if (!ent) return null;
      return { x: ent.root.position.x, y: ent.root.position.y + 0.1, z: ent.root.position.z, radius: 1.15 * (ent.root.scale.x || 1) };
    }
    return null;
  }

  // ── Editor dragging ───────────────────────────────────────────────────────
  beginDrag(kind: "furniture" | "memoryObject", id: string): boolean {
    if (kind === "furniture") {
      const ent = this.furniture.get(id);
      if (!ent) return false;
      this.drag = { key: `f:${id}`, kind, id, root: ent.root, x0: ent.x, z0: ent.z, y0: ent.y };
      return true;
    }
    const ent = this.memObjects.get(id);
    if (!ent) return false;
    this.drag = { key: `m:${id}`, kind, id, root: ent.root, x0: ent.x, z0: ent.z, y0: ent.y };
    return true;
  }

  dragTo(x: number, z: number): void {
    if (!this.drag) return;
    const c = clampToWorld(x, z);
    let cz = c.z;
    if (this.drag.kind === "memoryObject") {
      const ent = this.memObjects.get(this.drag.id);
      if (ent?.zone === "garden") cz = Math.max(6.2, Math.min(18.5, cz));
    }
    const ent = this.drag.kind === "furniture" ? this.furniture.get(this.drag.id) : this.memObjects.get(this.drag.id);
    if (ent) {
      ent.x = c.x;
      ent.z = cz;
    }
    this.drag.root.position.set(c.x, this.drag.y0, cz);
  }

  cancelDrag(): void {
    const d = this.drag;
    if (!d) return;
    this.drag = null;
    d.root.position.set(d.x0, d.y0, d.z0);
    const ent = d.kind === "furniture" ? this.furniture.get(d.id) : this.memObjects.get(d.id);
    if (ent) {
      ent.x = d.x0;
      ent.z = d.z0;
    }
  }

  endDrag(): DragResult | null {
    const d = this.drag;
    this.drag = null;
    if (!d) return null;
    const ent = d.kind === "furniture" ? this.furniture.get(d.id) : this.memObjects.get(d.id);
    if (!ent) return null;
    if (Math.hypot(ent.x - d.x0, ent.z - d.z0) < 0.04) return null;
    this.guards.set(d.key, { x: ent.x, z: ent.z, until: performance.now() + 3000 });
    return { kind: d.kind, id: d.id, x: ent.x, z: ent.z };
  }

  get isDragging(): boolean {
    return this.drag !== null;
  }

  dispose(): void {
    for (const uid of [...this.players.keys()]) this.removePlayer(uid);
    for (const id of [...this.pets.keys()]) this.removePet(id);
    for (const id of [...this.furniture.keys()]) this.removeFurniture(id);
    for (const ent of this.gifts.values()) {
      this.scene.remove(ent.root);
      disposeTree(ent.root);
    }
    this.gifts.clear();
    for (const ent of this.memObjects.values()) {
      this.scene.remove(ent.root);
      disposeTree(ent.root);
    }
    this.memObjects.clear();
    this.pickRoots = [];
  }
}
