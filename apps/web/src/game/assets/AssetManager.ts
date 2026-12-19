/**
 * Asset pipeline for optional rigged GLB / glTF assets (characters & props).
 *
 * Little Us ships with fully procedural characters (`characters/CharacterRig.ts`) and
 * procedural environment models so the game stays tiny on low-spec machines. This module
 * is the *drop-in pipeline* for higher-fidelity rigged assets:
 *
 *   1. Export a rigged model from Blender (glTF 2.0 binary, +Y up, metres, facing +Z).
 *   2. Put the file under `apps/web/public/assets/models/...`.
 *   3. Add an entry to `CHARACTER_MODELS` (or register one at runtime with `assetManager.register`).
 *   4. Read the clip names in `RiggedAssetBundle.clips` and map them in `clipMap`.
 *
 * Models are loaded lazily with a dynamic `import()` of `GLTFLoader`, cached by URL, and
 * cloned with `SkeletonUtils.clone` so skinned meshes share GPU buffers / textures.
 * Nothing in the manifest is enabled yet — see `assets/README.md` for the exact contract.
 */
import * as THREE from "three";

export type RiggedAssetKind = "character" | "prop";

export interface RiggedAssetEntry {
  id: string;
  kind: RiggedAssetKind;
  /** Path relative to the web app's public root, e.g. "assets/models/character_hero.glb". */
  url: string;
  /** Optional uniform scale applied to the loaded root. */
  scale?: number;
  /** Optional vertical offset (metres) so the feet rest on y = 0. */
  yOffset?: number;
  /** Map logical animation names (idle, walk, run…) to the glTF clip names. */
  clipMap?: Partial<Record<string, string>>;
  /** Extra metadata for UI (labels, author, license, source URL). */
  credit?: string;
}

export interface RiggedAssetBundle {
  entry: RiggedAssetEntry;
  /** Template scene from the loader — never add this directly to the game scene, clone it. */
  template: THREE.Group;
  animations: THREE.AnimationClip[];
  /** Actual clip names found inside the file (useful for building clipMap). */
  clipNames: string[];
}

const BASE = (import.meta as unknown as { env?: { BASE_URL?: string } }).env?.BASE_URL ?? "/";

/**
 * Shipped rigged-model manifest. Intentionally EMPTY: no rigged GLB is bundled with the
 * repository, every character in game is built procedurally by `createCharacterRig`.
 * Add entries here once licensed assets are placed in `public/assets/models/`.
 */
export const RIGGED_MODELS: RiggedAssetEntry[] = [];

/** Logical character animation → expected glTF clip name when `clipMap` is not provided. */
export const CHARACTER_CLIP_MAP: Record<string, string> = {
  idle: "Idle",
  walk: "Walk",
  run: "Run",
  sit: "Sit",
  wave: "Wave",
  dance: "Dance",
  hug: "Hug",
  hold_hands: "HoldHands",
  kiss: "Kiss",
  jump: "Jump",
  happy: "Happy",
  sad: "Sad",
  sleep: "Sleep",
  interact: "Interact",
};

class AssetManager {
  private bundles = new Map<string, Promise<RiggedAssetBundle>>();
  private registry = new Map<string, RiggedAssetEntry>();

  constructor() {
    for (const entry of RIGGED_MODELS) this.registry.set(entry.id, entry);
  }

  /** Resolve a public-relative path against Vite's base URL. */
  url(path: string): string {
    if (/^(https?:)?\//.test(path)) return path;
    return `${BASE}${path.replace(/^\.?\//, "")}`;
  }

  register(entry: RiggedAssetEntry): void {
    this.registry.set(entry.id, entry);
  }

  get(id: string): RiggedAssetEntry | undefined {
    return this.registry.get(id);
  }

  list(kind?: RiggedAssetKind): RiggedAssetEntry[] {
    const all = [...this.registry.values()];
    return kind ? all.filter((e) => e.kind === kind) : all;
  }

  has(id: string): boolean {
    return this.registry.has(id);
  }

  /**
   * Lazy-load a glTF/GLB asset. Resolves with the template scene + clips; repeated calls
   * for the same URL reuse the in-flight promise. Rejects cleanly if the file is missing.
   */
  load(entry: RiggedAssetEntry): Promise<RiggedAssetBundle> {
    const cacheKey = entry.url;
    const cached = this.bundles.get(cacheKey);
    if (cached) return cached;

    const task = (async (): Promise<RiggedAssetBundle> => {
      // Dynamic import keeps GLTFLoader out of the main bundle until a model is requested.
      const { GLTFLoader } = await import("three/examples/jsm/loaders/GLTFLoader.js");
      const loader = new GLTFLoader();
      const gltf = await loader.loadAsync(this.url(entry.url));
      const root = gltf.scene;
      root.name = root.name || entry.id;
      root.traverse((o) => {
        const mesh = o as THREE.Mesh;
        if (mesh.isMesh) {
          mesh.castShadow = true;
          mesh.receiveShadow = true;
          // Normalise materials so the pastel stylised lighting stays consistent.
          const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
          for (const m of mats) {
            const std = m as THREE.MeshStandardMaterial;
            if (std && typeof std.roughness === "number") {
              std.roughness = Math.max(0.55, Math.min(1, std.roughness));
              std.metalness = Math.min(0.15, std.metalness ?? 0);
            }
          }
        }
      });
      if (entry.scale && entry.scale !== 1) root.scale.multiplyScalar(entry.scale);
      if (entry.yOffset) root.position.y += entry.yOffset;
      root.updateMatrixWorld(true);
      return {
        entry,
        template: root,
        animations: gltf.animations ?? [],
        clipNames: (gltf.animations ?? []).map((c) => c.name),
      };
    })();

    // Drop failed loads from the cache so a later retry can succeed.
    task.catch(() => {
      if (this.bundles.get(cacheKey) === task) this.bundles.delete(cacheKey);
    });
    this.bundles.set(cacheKey, task);
    return task;
  }

  /** Load by registered id. */
  loadById(id: string): Promise<RiggedAssetBundle> {
    const entry = this.registry.get(id);
    if (!entry) return Promise.reject(new Error(`Unknown rigged asset: ${id}`));
    return this.load(entry);
  }

  /**
   * Clone a loaded asset for instancing in the world while preserving skinned-mesh
   * bindings (SkeletonUtils.clone re-binds bones per skeleton).
   */
  async instantiate(bundle: RiggedAssetBundle): Promise<THREE.Group> {
    const { clone } = await import("three/examples/jsm/utils/SkeletonUtils.js");
    const instance = clone(bundle.template) as THREE.Group;
    instance.userData.assetId = bundle.entry.id;
    return instance;
  }

  /**
   * Build an AnimationMixer play helper for a cloned instance. Returns `play(key)` which
   * cross-fades to the mapped clip (falls back to `idle`), and `update(dt)`.
   */
  createAnimator(instance: THREE.Object3D, bundle: RiggedAssetBundle) {
    const mixer = new THREE.AnimationMixer(instance);
    const byName = new Map(bundle.animations.map((c) => [c.name, c]));
    const actions = new Map<string, THREE.AnimationAction>();
    let current: THREE.AnimationAction | null = null;
    const resolve = (key: string): THREE.AnimationClip | undefined => {
      const mapped = bundle.entry.clipMap?.[key] ?? CHARACTER_CLIP_MAP[key];
      return (mapped ? byName.get(mapped) : undefined) ?? byName.get(key);
    };
    const play = (key: string, fade = 0.22): boolean => {
      const clip = resolve(key) ?? resolve("idle");
      if (!clip) return false;
      let action = actions.get(clip.name);
      if (!action) {
        action = mixer.clipAction(clip);
        actions.set(clip.name, action);
      }
      if (current === action) return true;
      action.reset().fadeIn(fade).play();
      current?.fadeOut(fade);
      current = action;
      return true;
    };
    return {
      play,
      update: (dt: number) => mixer.update(dt),
      hasClip: (key: string): boolean => Boolean(resolve(key)),
      dispose: () => mixer.stopAllAction(),
    };
  }

  /** Clear cached load failures (loaded templates stay cached for reuse). */
  clearFailed(): void {
    for (const [key, task] of this.bundles) {
      task.catch(() => {
        this.bundles.delete(key);
      });
    }
  }
}

export const assetManager = new AssetManager();
