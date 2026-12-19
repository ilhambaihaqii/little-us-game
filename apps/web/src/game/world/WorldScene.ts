import * as THREE from "three";
import type { CharacterAnimation, Gift, Memory, RoomZone } from "@little-us/types";
import { clamp, zoneAt } from "@little-us/shared";
import type { ClientWorldSnapshot } from "../../stores/worldStore";
import { useWorldStore } from "../../stores/worldStore";
import { disposeTree, makeLabelSprite } from "../utils";
import { createEnvironment, type EnvironmentHandle } from "./WorldEnvironment";
import { EntityManager, type EntityContext, type LocalPose } from "./WorldEntities";
import { QUALITY_EVENT, resolveGraphicsQuality, type GraphicsQuality } from "../quality";

// ── Public API ───────────────────────────────────────────────────────────────
export type SelectionKind = "partner" | "pet" | "furniture" | "gift" | "memoryObject";
export interface SceneSelection {
  kind: SelectionKind;
  id: string;
}
export type CameraPreset = "world" | "follow" | "near" | "top";
export type SceneMode = "play" | "editor";

export interface SceneContext {
  snapshot: ClientWorldSnapshot;
  localUserId: string;
  gifts: Record<string, Gift>;
  memories: Record<string, Memory>;
  lastEmote: { userId: string; name: string; emoji: string; at: number } | null;
}

export interface WorldSceneOptions {
  container: HTMLElement;
  localUserId: string;
  onSelect?: (sel: SceneSelection | null) => void;
  onZoneChange?: (zone: RoomZone) => void;
}

const HELD_INTERACTIONS = new Set(["hug", "hold_hands", "dance", "sit", "kiss"]);
const WALK_SPEED = 4.2;
const RUN_SPEED = 6.6;
const MOVE_INTERVAL = 66;
const PRESETS: Record<Exclude<CameraPreset, "world">, { pitch: number; dist: number }> = {
  follow: { pitch: 0.62, dist: 10.8 },
  near: { pitch: 0.34, dist: 5.9 },
  top: { pitch: 1.18, dist: 15 },
};
const ZOOM_MIN = 3.2;
const ZOOM_MAX = 20;
const ACTION_KEYS: Record<string, { anim: CharacterAnimation; ms: number }> = {
  " ": { anim: "jump", ms: 950 },
  q: { anim: "wave", ms: 2300 },
  e: { anim: "interact", ms: 1500 },
  h: { anim: "happy", ms: 1700 },
  j: { anim: "sad", ms: 2700 },
  z: { anim: "sleep", ms: 3600 },
};
const WORLD_CAM_POS = new THREE.Vector3(0, 30, 35);
const WORLD_CAM_LOOK = new THREE.Vector3(0, 0, 4.2);

function lerpAngle(a: number, b: number, t: number): number {
  let d = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
}

function isTypingTarget(el: EventTarget | null): boolean {
  const t = el as HTMLElement | null;
  if (!t || !t.tagName) return false;
  const tag = t.tagName.toLowerCase();
  return tag === "input" || tag === "textarea" || tag === "select" || Boolean(t.isContentEditable);
}

interface EmoteBubble {
  sprite: THREE.Sprite;
  age: number;
  life: number;
  base: THREE.Vector3;
  s0: THREE.Vector2;
}

export class WorldScene {
  readonly canRender = true;
  private opts: WorldSceneOptions;
  private container: HTMLElement;
  private canvas: HTMLCanvasElement;
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera: THREE.PerspectiveCamera;
  private env: EnvironmentHandle;
  private entities: EntityManager;
  private fx = new THREE.Group();
  private isMobile: boolean;
  private quality: GraphicsQuality;
  private dprScale = 1;
  private resizeObs: ResizeObserver;

  // Context / state
  private ctx: SceneContext | null = null;
  private lastCtx: SceneContext | null = null;
  private lastSnap: ClientWorldSnapshot | null = null;
  private lastWorldKey = "";
  private mode: SceneMode = "play";
  private inputEnabled = true;
  private preset: CameraPreset = "follow";
  private selected: SceneSelection | null = null;
  private lastZone: RoomZone | null = null;

  // Local simulation
  private lx = 0;
  private lz = 0;
  private lrot = 0;
  private lanim: CharacterAnimation = "idle";
  private localInit = false;
  private keys = new Set<string>();
  private joystick = { x: 0, y: 0 };
  private lastMoveSentAt = 0;
  private lastSentKey = "";
  private actionAnim: CharacterAnimation | null = null;
  private actionUntil = 0;
  private lastSpeed = 0;
  private lastTurn = 0;

  // Camera
  private orbitYaw = 0;
  private orbitPitch = PRESETS.follow.pitch;
  private orbitDist = PRESETS.follow.dist;
  private orbitPitchTarget = PRESETS.follow.pitch;
  private orbitDistTarget = PRESETS.follow.dist;
  private camRay = new THREE.Ray();
  private camDir = new THREE.Vector3();
  private camHit = new THREE.Vector3();
  private camPos = new THREE.Vector3(0, 16, 20);
  private camLook = new THREE.Vector3(0, 1, 0);
  private camSnap = true;

  // Selection ring
  private ring: THREE.Group;
  private ringMat1: THREE.MeshBasicMaterial;
  private ringMat2: THREE.MeshBasicMaterial;

  // Emotes
  private emoteBubbles: EmoteBubble[] = [];
  private lastEmoteAt = 0;

  // Picking / input
  private raycaster = new THREE.Raycaster();
  private ndc = new THREE.Vector2();
  private groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  private pointers = new Map<number, { x: number; y: number }>();
  private orbit: { id: number; lastX: number; lastY: number; moved: number; button: number } | null = null;
  private pinch: { dist: number; x: number; y: number } | null = null;
  private dragging: { pointerId: number; kind: "furniture" | "memoryObject"; id: string; offX: number; offZ: number; moved: boolean } | null = null;
  private tmpA = new THREE.Vector3();
  private tmpB = new THREE.Vector3();
  private fwd = new THREE.Vector3();

  // Loop
  private disposed = false;
  private raf = 0;
  private time = 0;
  private lastTime = 0;
  private fpsAcc = 0;
  private fpsFrames = 0;
  private lowFpsStreak = 0;
  private qualityLowered = false;

  constructor(opts: WorldSceneOptions) {
    this.opts = opts;
    this.container = opts.container;
    this.isMobile = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) || window.innerWidth < 820;
    this.quality = resolveGraphicsQuality();
    const rich = this.quality !== "low";

    this.renderer = new THREE.WebGLRenderer({ antialias: rich && !this.isMobile, powerPreference: "high-performance", alpha: false });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.NeutralToneMapping;
    this.renderer.toneMappingExposure = 1.04;
    this.renderer.shadowMap.enabled = this.quality !== "low";
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.canvas = this.renderer.domElement;
    this.canvas.style.display = "block";
    this.canvas.style.width = "100%";
    this.canvas.style.height = "100%";
    this.canvas.style.touchAction = "none";
    this.canvas.style.outline = "none";
    this.canvas.style.userSelect = "none";
    this.canvas.setAttribute("aria-label", "Dunia 3D Little Us");
    this.container.appendChild(this.canvas);

    this.camera = new THREE.PerspectiveCamera(46, 1, 0.1, 240);
    this.scene.add(this.fx);
    this.env = createEnvironment(this.scene, { quality: this.quality });
    this.env.applyWorld(null);
    this.entities = new EntityManager(this.scene);

    // Selection ring
    this.ring = new THREE.Group();
    this.ringMat1 = new THREE.MeshBasicMaterial({ color: "#FFFFFF", transparent: true, opacity: 0.95, depthWrite: false });
    this.ringMat2 = new THREE.MeshBasicMaterial({ color: "#F4A6C0", transparent: true, opacity: 0.9, depthWrite: false });
    this.ringMat1.userData.own = true;
    this.ringMat2.userData.own = true;
    const t1 = new THREE.Mesh(new THREE.TorusGeometry(0.8, 0.055, 8, 40), this.ringMat1);
    t1.rotation.x = Math.PI / 2;
    t1.position.y = 0.03;
    const t2 = new THREE.Mesh(new THREE.TorusGeometry(0.93, 0.032, 8, 44), this.ringMat2);
    t2.rotation.x = Math.PI / 2;
    t2.position.y = 0.03;
    const discMat = new THREE.MeshBasicMaterial({ color: "#FFFFFF", transparent: true, opacity: 0.14, depthWrite: false, side: THREE.DoubleSide });
    discMat.userData.own = true;
    const disc = new THREE.Mesh(new THREE.CircleGeometry(0.8, 36), discMat);
    disc.rotation.x = -Math.PI / 2;
    disc.position.y = 0.02;
    this.ring.add(disc, t1, t2);
    this.ring.visible = false;
    this.scene.add(this.ring);

    // Events
    this.canvas.addEventListener("pointerdown", this.onPointerDown);
    window.addEventListener("pointermove", this.onPointerMove, { passive: true });
    window.addEventListener("pointerup", this.onPointerUp);
    window.addEventListener("pointercancel", this.onPointerCancel);
    this.canvas.addEventListener("wheel", this.onWheel, { passive: false });
    this.canvas.addEventListener("contextmenu", this.onContextMenu);
    window.addEventListener("keydown", this.onKeyDown);
    window.addEventListener("keyup", this.onKeyUp);
    window.addEventListener("blur", this.onBlur);
    window.addEventListener(QUALITY_EVENT, this.onQualityEvent);

    this.resizeObs = new ResizeObserver(() => this.resize());
    this.resizeObs.observe(this.container);
    this.resize();
    this.lastTime = performance.now();
    this.raf = requestAnimationFrame(this.frame);
  }

  // ── Public controls ───────────────────────────────────────────────────────
  updateContext(ctx: SceneContext | null): void {
    this.ctx = ctx;
  }

  setMode(mode: SceneMode): void {
    if (this.mode === mode) return;
    this.mode = mode;
    this.keys.clear();
    if (mode !== "editor") {
      if (this.dragging) {
        this.dragging = null;
        this.entities.cancelDrag();
      }
      this.canvas.style.cursor = "";
    }
  }

  setInputEnabled(enabled: boolean): void {
    this.inputEnabled = enabled;
    if (!enabled) {
      this.keys.clear();
      this.joystick.x = 0;
      this.joystick.y = 0;
    }
  }

  setJoystick(x: number, y: number): void {
    this.joystick.x = clamp(x, -1, 1);
    this.joystick.y = clamp(y, -1, 1);
  }

  setSelected(sel: SceneSelection | null): void {
    this.selected = sel;
  }

  setCameraPreset(preset: CameraPreset): void {
    this.preset = preset;
    if (preset !== "world") {
      this.orbitPitchTarget = PRESETS[preset].pitch;
      this.orbitDistTarget = PRESETS[preset].dist;
    }
  }

  /** Trigger a solo animation (jump / wave / interact / happy / sad / sleep) and sync it as the move animation. */
  triggerAction(anim: CharacterAnimation, ms = 1400): void {
    if (this.mode !== "play" || !this.inputEnabled) return;
    this.actionAnim = anim;
    this.actionUntil = performance.now() + ms;
  }

  getQuality(): GraphicsQuality {
    return this.quality;
  }

  getCameraPreset(): CameraPreset {
    return this.preset;
  }

  resetCamera(): void {
    this.orbitYaw = 0;
    if (this.preset !== "world") {
      this.orbitPitchTarget = PRESETS[this.preset].pitch;
      this.orbitDistTarget = PRESETS[this.preset].dist;
    }
  }

  destroy(): void {
    if (this.disposed) return;
    this.disposed = true;
    cancelAnimationFrame(this.raf);
    this.resizeObs.disconnect();
    this.canvas.removeEventListener("pointerdown", this.onPointerDown);
    window.removeEventListener("pointermove", this.onPointerMove);
    window.removeEventListener("pointerup", this.onPointerUp);
    window.removeEventListener("pointercancel", this.onPointerCancel);
    this.canvas.removeEventListener("wheel", this.onWheel);
    this.canvas.removeEventListener("contextmenu", this.onContextMenu);
    window.removeEventListener("keydown", this.onKeyDown);
    window.removeEventListener("keyup", this.onKeyUp);
    window.removeEventListener("blur", this.onBlur);
    window.removeEventListener(QUALITY_EVENT, this.onQualityEvent);
    for (const b of this.emoteBubbles) disposeTree(b.sprite);
    this.emoteBubbles = [];
    this.entities.dispose();
    this.env.dispose();
    this.ring.removeFromParent();
    disposeTree(this.ring);
    this.renderer.dispose();
    this.canvas.remove();
    this.ctx = null;
  }

  // ── Frame loop ────────────────────────────────────────────────────────────
  private frame = (): void => {
    if (this.disposed) return;
    this.raf = requestAnimationFrame(this.frame);
    const now = performance.now();
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
    this.lastTime = now;
    this.time += dt;

    this.syncFromContext();
    const pose = this.updateLocal(dt, now);
    this.entities.update(dt, this.time, pose);
    this.updateEmotes(dt);
    if (this.ctx) this.env.updateGarden(this.ctx.snapshot.minigame.garden.plots);
    this.env.update(dt, this.time);
    this.updateRing();
    this.updateCamera(dt);
    this.trackFps(dt);
    this.renderer.render(this.scene, this.camera);
  };

  private syncFromContext(): void {
    const ctx = this.ctx;
    if (!ctx) return;
    if (ctx === this.lastCtx && ctx.snapshot === this.lastSnap) return;
    this.lastCtx = ctx;
    this.lastSnap = ctx.snapshot;
    const snap = ctx.snapshot;

    // Theme / weather
    const w = snap.world;
    const wKey = w ? `${w.theme}|${w.weather}|${w.floorColor}|${w.wallColor}|${w.gardenStyle}` : "default";
    if (wKey !== this.lastWorldKey) {
      this.lastWorldKey = wKey;
      this.env.applyWorld(w);
    }

    // Entities
    const ectx: EntityContext = { snapshot: snap, localUserId: ctx.localUserId, gifts: ctx.gifts, memories: ctx.memories };
    this.entities.sync(ectx);

    this.syncEmotes();
  }

  // ── Local player movement ─────────────────────────────────────────────────
  private updateLocal(dt: number, now: number): (LocalPose & { visible: boolean }) | null {
    const server = this.entities.getLocalServerPose();
    if (!server) {
      this.localInit = false;
      return null;
    }
    if (!this.localInit) {
      this.lx = server.x;
      this.lz = server.z;
      this.lrot = server.rotation;
      this.lanim = server.animation;
      this.localInit = true;
      this.lastSentKey = "";
    }
    const locked = Boolean(server.followingId) || HELD_INTERACTIONS.has(server.interaction);
    if (locked) {
      const k = 1 - Math.exp(-dt * 12);
      this.actionAnim = null;
      this.lx += (server.x - this.lx) * k;
      this.lz += (server.z - this.lz) * k;
      this.lrot = lerpAngle(this.lrot, server.rotation, k);
      this.lanim = server.animation;
      this.lastSpeed += (0 - this.lastSpeed) * k;
      this.lastTurn += (0 - this.lastTurn) * k;
      this.lastSentKey = `${this.lx.toFixed(2)}|${this.lz.toFixed(2)}|${this.lanim}|server`;
      return { x: this.lx, z: this.lz, rot: this.lrot, anim: this.lanim, speed: 0, turn: 0, visible: true };
    }
    if (Math.hypot(server.x - this.lx, server.z - this.lz) > 4 && now - this.lastMoveSentAt > 600) {
      this.lx = server.x;
      this.lz = server.z;
    }

    let ix = 0;
    let iz = 0;
    const typing = isTypingTarget(document.activeElement);
    const canInput = this.mode === "play" && this.inputEnabled && !typing;
    const joyMag = Math.hypot(this.joystick.x, this.joystick.y);
    if (canInput) {
      if (this.keys.has("w") || this.keys.has("arrowup")) iz += 1;
      if (this.keys.has("s") || this.keys.has("arrowdown")) iz -= 1;
      if (this.keys.has("d") || this.keys.has("arrowright")) ix += 1;
      if (this.keys.has("a") || this.keys.has("arrowleft")) ix -= 1;
      ix += this.joystick.x;
      iz += this.joystick.y;
    }
    const len = Math.hypot(ix, iz);
    const moving = len > 0.08;
    const running = moving && (this.keys.has("shift") || (canInput && joyMag > 0.86));

    const prevRot = this.lrot;
    let stepSpeed = 0;
    if (moving) {
      const mag = Math.min(1, len);
      const nx = ix / len;
      const nz = iz / len;
      this.camera.getWorldDirection(this.fwd);
      this.fwd.y = 0;
      if (this.fwd.lengthSq() < 1e-4) this.fwd.set(0, 0, -1);
      this.fwd.normalize();
      // camera-relative: forward = camera view direction on the ground, right = cross(forward, up)
      const dx = this.fwd.x * nz - this.fwd.z * nx;
      const dz = this.fwd.z * nz + this.fwd.x * nx;
      const speed = running ? RUN_SPEED : WALK_SPEED;
      stepSpeed = speed * mag;
      this.actionAnim = null;
      this.lx = clamp(this.lx + dx * speed * mag * dt, -19, 19);
      this.lz = clamp(this.lz + dz * speed * mag * dt, -11, 19);
      this.lrot = lerpAngle(this.lrot, Math.atan2(dx, dz), 1 - Math.exp(-dt * 14));
      this.lanim = running ? "run" : "walk";
    } else {
      if (this.actionAnim && now < this.actionUntil) this.lanim = this.actionAnim;
      else {
        this.actionAnim = null;
        this.lanim = server.animation === "wave" ? "wave" : "idle";
      }
    }
    // Ground speed drives stride phase (no sliding feet) and turn rate adds lean / hair sway.
    this.lastSpeed += (stepSpeed - this.lastSpeed) * (1 - Math.exp(-dt * 16));
    let dRot = this.lrot - prevRot;
    while (dRot > Math.PI) dRot -= Math.PI * 2;
    while (dRot < -Math.PI) dRot += Math.PI * 2;
    this.lastTurn += (dRot / Math.max(0.001, dt) - this.lastTurn) * (1 - Math.exp(-dt * 10));

    // Zone callback
    const zone = zoneAt(this.lx, this.lz);
    if (zone !== this.lastZone) {
      this.lastZone = zone;
      this.opts.onZoneChange?.(zone);
    }

    // Throttled, state-change-only move messages
    const key = `${this.lx.toFixed(2)}|${this.lz.toFixed(2)}|${this.lrot.toFixed(2)}|${this.lanim}`;
    if (key !== this.lastSentKey && now - this.lastMoveSentAt >= MOVE_INTERVAL) {
      this.lastSentKey = key;
      this.lastMoveSentAt = now;
      useWorldStore.getState().send("move", { x: this.lx, z: this.lz, rotation: this.lrot, animation: this.lanim });
    }
    return { x: this.lx, z: this.lz, rot: this.lrot, anim: this.lanim, speed: this.lastSpeed, turn: this.lastTurn, visible: true };
  }

  // ── Emote bubbles ─────────────────────────────────────────────────────────
  private syncEmotes(): void {
    const e = this.ctx?.lastEmote;
    if (!e || e.at === this.lastEmoteAt) return;
    this.lastEmoteAt = e.at;
    const anchor = this.entities.getPlayerAnchor(e.userId);
    const base = anchor ?? this.tmpA.set(this.lx, 3.1, this.lz).clone();
    const sprite = makeLabelSprite(e.emoji, {
      fontSize: 76,
      worldHeight: 1.0,
      bg: "rgba(255,255,255,0.96)",
      border: "#F4A6C0",
      paddingX: 26,
      paddingY: 16,
      color: "#6B4F5E",
    });
    (sprite.material as THREE.SpriteMaterial).userData.own = true;
    sprite.position.copy(base);
    this.fx.add(sprite);
    this.emoteBubbles.push({ sprite, age: 0, life: 2.9, base, s0: new THREE.Vector2(sprite.scale.x, sprite.scale.y) });
  }

  private updateEmotes(dt: number): void {
    for (let i = this.emoteBubbles.length - 1; i >= 0; i--) {
      const b = this.emoteBubbles[i];
      b.age += dt;
      const t = b.age / b.life;
      if (t >= 1) {
        this.fx.remove(b.sprite);
        disposeTree(b.sprite);
        this.emoteBubbles.splice(i, 1);
        continue;
      }
      const rise = 1 - Math.pow(1 - Math.min(1, t * 1.25), 2);
      b.sprite.position.set(b.base.x, b.base.y + rise * 0.95, b.base.z);
      const pop = Math.min(1, b.age / 0.16);
      const s = pop * (1 + Math.sin(b.age * 9) * 0.05);
      b.sprite.scale.set(b.s0.x * s, b.s0.y * s, 1);
      (b.sprite.material as THREE.SpriteMaterial).opacity = t > 0.7 ? Math.max(0, 1 - (t - 0.7) / 0.3) : 1;
    }
  }

  // ── Ring & camera ─────────────────────────────────────────────────────────
  private updateRing(): void {
    if (!this.selected) {
      this.ring.visible = false;
      return;
    }
    const target = this.entities.getRingTarget(this.selected.kind, this.selected.id);
    if (!target) {
      this.ring.visible = false;
      return;
    }
    this.ring.visible = true;
    this.ring.position.set(target.x, target.y, target.z);
    const pulse = 1 + Math.sin(this.time * 4.2) * 0.045;
    this.ring.scale.setScalar((target.radius / 0.8) * pulse);
    this.ringMat1.opacity = 0.82 + Math.sin(this.time * 4.2) * 0.14;
  }

  /** Pull the camera in front of any tall wall between the focus point and the camera. */
  private resolveCamera(look: THREE.Vector3, pos: THREE.Vector3): void {
    const maxDist = pos.distanceTo(look);
    if (maxDist < 0.01) return;
    this.camDir.copy(pos).sub(look).divideScalar(maxDist);
    this.camRay.set(look, this.camDir);
    let best = maxDist;
    for (const box of this.env.cameraColliders) {
      if (box.containsPoint(look)) continue;
      const hit = this.camRay.intersectBox(box, this.camHit);
      if (hit) {
        const d = hit.distanceTo(look);
        if (d < best) best = d;
      }
    }
    if (best < maxDist) pos.copy(look).addScaledVector(this.camDir, Math.max(1.15, best - 0.32));
  }

  private updateCamera(dt: number): void {
    const ez = 1 - Math.exp(-dt * 11);
    this.orbitPitch += (this.orbitPitchTarget - this.orbitPitch) * ez;
    this.orbitDist += (this.orbitDistTarget - this.orbitDist) * ez;
    let desiredPos: THREE.Vector3;
    let desiredLook: THREE.Vector3;
    if (this.preset === "world") {
      desiredPos = WORLD_CAM_POS;
      desiredLook = WORLD_CAM_LOOK;
    } else {
      const focusY = this.preset === "near" ? 1.18 : this.preset === "top" ? 0.25 : 1.0;
      const cp = Math.cos(this.orbitPitch);
      const sp = Math.sin(this.orbitPitch);
      desiredPos = this.tmpA.set(
        this.lx + Math.sin(this.orbitYaw) * cp * this.orbitDist,
        Math.max(0.8, focusY + sp * this.orbitDist),
        this.lz + Math.cos(this.orbitYaw) * cp * this.orbitDist,
      );
      desiredLook = this.tmpB.set(this.lx, focusY, this.lz);
      this.resolveCamera(desiredLook, desiredPos);
    }
    const k = this.camSnap ? 1 : 1 - Math.exp(-dt * (this.preset === "world" ? 4.5 : 7.5));
    this.camSnap = false;
    this.camPos.lerp(desiredPos, k);
    this.camLook.lerp(desiredLook, k);
    if (this.preset !== "world") this.resolveCamera(this.camLook, this.camPos);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camLook);
  }

  private onQualityEvent = (e: Event): void => {
    const q = (e as CustomEvent).detail as GraphicsQuality;
    if (q === "low" || q === "medium" || q === "high") this.applyQuality(q);
  };

  private applyQuality(q: GraphicsQuality): void {
    if (this.quality === q) return;
    this.quality = q;
    const rich = q !== "low";
    this.renderer.shadowMap.enabled = rich;
    this.renderer.shadowMap.needsUpdate = true;
    this.env.setQuality(q);
    this.scene.traverse((o) => {
      const m = (o as THREE.Mesh).material as THREE.Material | THREE.Material[] | undefined;
      if (Array.isArray(m)) m.forEach((x) => (x.needsUpdate = true));
      else if (m) m.needsUpdate = true;
    });
    this.qualityLowered = false;
    this.lowFpsStreak = 0;
    this.dprScale = 1;
    this.resize();
  }

  // ── Picking & pointer handling ────────────────────────────────────────────
  private setRay(clientX: number, clientY: number): void {
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width < 2 || rect.height < 2) return;
    this.ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.ndc, this.camera);
  }

  private pickAt(clientX: number, clientY: number): { kind: string; id: string } | null {
    this.setRay(clientX, clientY);
    const hits = this.raycaster.intersectObjects(this.entities.pickRoots, true);
    for (const h of hits) {
      let o: THREE.Object3D | null = h.object;
      while (o) {
        const k = o.userData?.pickKind as string | undefined;
        if (k) return { kind: k, id: String(o.userData.pickId || "") };
        o = o.parent;
      }
    }
    return null;
  }

  private select(sel: SceneSelection | null): void {
    this.selected = sel;
    this.opts.onSelect?.(sel);
  }

  private groundPoint(clientX: number, clientY: number): THREE.Vector3 | null {
    this.setRay(clientX, clientY);
    const p = new THREE.Vector3();
    return this.raycaster.ray.intersectPlane(this.groundPlane, p) ? p : null;
  }

  private onPointerDown = (e: PointerEvent): void => {
    this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (this.pointers.size === 2) {
      // Begin pinch zoom
      this.orbit = null;
      const pts = [...this.pointers.values()];
      this.pinch = {
        dist: Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y) || 1,
        x: (pts[0].x + pts[1].x) / 2,
        y: (pts[0].y + pts[1].y) / 2,
      };
      return;
    }
    if (this.pointers.size > 1) return;
    this.pinch = null;

    // Editor: start dragging placed furniture / memory objects
    if (this.mode === "editor" && e.button === 0) {
      const hit = this.pickAt(e.clientX, e.clientY);
      if (hit && (hit.kind === "furniture" || hit.kind === "memoryObject")) {
        const kind = hit.kind;
        const target = this.entities.getRingTarget(kind, hit.id);
        const p = this.groundPoint(e.clientX, e.clientY);
        if (target && p && this.entities.beginDrag(kind, hit.id)) {
          this.dragging = { pointerId: e.pointerId, kind, id: hit.id, offX: p.x - target.x, offZ: p.z - target.z, moved: false };
          this.select({ kind, id: hit.id });
          this.canvas.style.cursor = "grabbing";
          return;
        }
      }
    }

    this.orbit = { id: e.pointerId, lastX: e.clientX, lastY: e.clientY, moved: 0, button: e.button };
  };

  private onPointerMove = (e: PointerEvent): void => {
    const prev = this.pointers.get(e.pointerId);
    if (prev) {
      prev.x = e.clientX;
      prev.y = e.clientY;
    }

    // Pinch zoom / two-finger orbit
    if (this.pinch && this.pointers.size >= 2) {
      const pts = [...this.pointers.values()];
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y) || 1;
      const mx = (pts[0].x + pts[1].x) / 2;
      const my = (pts[0].y + pts[1].y) / 2;
      if (this.preset !== "world") {
        this.orbitDistTarget = clamp(this.orbitDistTarget * (this.pinch.dist / dist), ZOOM_MIN, ZOOM_MAX);
        this.orbitYaw -= (mx - this.pinch.x) * 0.008;
        this.orbitPitchTarget = clamp(this.orbitPitchTarget + (my - this.pinch.y) * 0.005, 0.16, 1.32);
      }
      this.pinch = { dist, x: mx, y: my };
      return;
    }

    // Dragging a furniture item / memory object
    if (this.dragging && e.pointerId === this.dragging.pointerId) {
      const p = this.groundPoint(e.clientX, e.clientY);
      if (p) {
        this.dragging.moved = true;
        this.entities.dragTo(p.x - this.dragging.offX, p.z - this.dragging.offZ);
      }
      return;
    }

    // Orbit camera
    if (this.orbit && e.pointerId === this.orbit.id) {
      const dx = e.clientX - this.orbit.lastX;
      const dy = e.clientY - this.orbit.lastY;
      this.orbit.lastX = e.clientX;
      this.orbit.lastY = e.clientY;
      this.orbit.moved += Math.abs(dx) + Math.abs(dy);
      if (this.orbit.moved > 6 && this.preset !== "world") {
        this.orbitYaw -= dx * 0.0065;
        this.orbitPitchTarget = clamp(this.orbitPitchTarget + dy * 0.0045, 0.16, 1.32);
      }
      return;
    }

    // Hover cursor (mouse only)
    if (e.pointerType === "mouse" && this.pointers.size === 0 && e.target === this.canvas) {
      const hit = this.pickAt(e.clientX, e.clientY);
      if (this.mode === "editor" && hit && (hit.kind === "furniture" || hit.kind === "memoryObject")) {
        this.canvas.style.cursor = "grab";
      } else {
        this.canvas.style.cursor = hit && hit.kind !== "self" ? "pointer" : "";
      }
    }
  };

  private onPointerUp = (e: PointerEvent): void => {
    this.pointers.delete(e.pointerId);
    if (this.pointers.size < 2) this.pinch = null;

    if (this.dragging && e.pointerId === this.dragging.pointerId) {
      const drag = this.dragging;
      this.dragging = null;
      this.canvas.style.cursor = "";
      const res = this.entities.endDrag();
      if (res && drag.moved) {
        const send = useWorldStore.getState().send;
        if (res.kind === "furniture") {
          send("furniture:update", { id: res.id, x: res.x, z: res.z, room: zoneAt(res.x, res.z) });
        } else {
          send("memory_object:update", { id: res.id, x: res.x, z: res.z });
        }
      }
      return;
    }

    if (this.orbit && e.pointerId === this.orbit.id) {
      const orbit = this.orbit;
      this.orbit = null;
      if (orbit.moved <= 6 && orbit.button === 0 && e.type === "pointerup") {
        const hit = this.pickAt(e.clientX, e.clientY);
        if (!hit || hit.kind === "self") {
          this.select(null);
        } else {
          this.select({ kind: hit.kind as SelectionKind, id: hit.id });
        }
      }
    }
  };

  private onPointerCancel = (e: PointerEvent): void => {
    this.pointers.delete(e.pointerId);
    if (this.pointers.size < 2) this.pinch = null;
    if (this.dragging && e.pointerId === this.dragging.pointerId) {
      this.dragging = null;
      this.entities.cancelDrag();
      this.canvas.style.cursor = "";
    }
    if (this.orbit && e.pointerId === this.orbit.id) this.orbit = null;
  };

  private onWheel = (e: WheelEvent): void => {
    e.preventDefault();
    if (this.preset === "world") return;
    this.orbitDistTarget = clamp(this.orbitDistTarget * (1 + e.deltaY * 0.0012), ZOOM_MIN, ZOOM_MAX);
  };

  private onContextMenu = (e: Event): void => {
    e.preventDefault();
  };

  private onKeyDown = (e: KeyboardEvent): void => {
    if (!this.inputEnabled || this.mode !== "play") return;
    if (isTypingTarget(e.target)) return;
    const k = e.key.toLowerCase();
    if (k === "w" || k === "a" || k === "s" || k === "d" || k === "shift" || k.startsWith("arrow")) {
      if (k.startsWith("arrow")) e.preventDefault();
      this.keys.add(k === "shift" ? "shift" : k);
      return;
    }
    const action = ACTION_KEYS[k];
    if (action && !e.repeat) {
      if (k === " ") e.preventDefault();
      this.triggerAction(action.anim, action.ms);
    }
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    const k = e.key.toLowerCase();
    this.keys.delete(k === "shift" ? "shift" : k);
  };

  private onBlur = (): void => {
    this.keys.clear();
    this.orbit = null;
    this.pointers.clear();
    this.pinch = null;
  };

  // ── Sizing & quality ──────────────────────────────────────────────────────
  private resize(): void {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    if (w < 2 || h < 2) return;
    const cap = this.quality === "low" ? 1 : this.quality === "medium" ? (this.isMobile ? 1.25 : 1.5) : this.isMobile ? 1.4 : 2;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, cap) * this.dprScale);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  private trackFps(dt: number): void {
    this.fpsAcc += dt;
    this.fpsFrames += 1;
    if (this.fpsAcc < 1.2) return;
    const fps = this.fpsFrames / this.fpsAcc;
    this.fpsAcc = 0;
    this.fpsFrames = 0;
    if (fps < 22 && !this.qualityLowered && this.dprScale === 1) {
      this.lowFpsStreak += 1;
      if (this.lowFpsStreak >= 2) {
        this.qualityLowered = true;
        this.dprScale = 0.72;
        this.resize();
      }
    } else if (fps >= 26) {
      this.lowFpsStreak = 0;
    }
  }
}
