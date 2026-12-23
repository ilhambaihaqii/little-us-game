import * as THREE from "three";
import { GLTFLoader, type GLTF } from "three/examples/jsm/loaders/GLTFLoader.js";
import { clone as cloneSkeleton } from "three/examples/jsm/utils/SkeletonUtils.js";
import type { CharacterAnimation, CharacterLook, EquippedGift } from "@little-us/types";
import { createPoseAnimator } from "./CharacterAnimator";
import { createCharacterRig, type CharacterRig } from "./CharacterRig";
import { disposeTree } from "../utils";

/**
 * Rig for the baked Hunyuan 3D characters (`little-us-boy.glb` / `little-us-girl.glb`).
 *
 * The GLBs already contain vertex colours, the painted face texture, a 13-bone skeleton and
 * skin weights (see the bake pipeline), so the runtime only has to clone the skeleton per
 * instance and drive its bones with the shared pose animator. Bone rest rotations are identity
 * and bone local axes match the character axes (feet on y = 0, facing +z).
 */

export type HunyuanModelKind = "boy" | "girl";

/** Arm splay baked into the arm bind pose (radians, outward from vertical). */
const BIND_ARM = 0.3;

const TARGET_HEIGHT = 1.85;

/** The chibi heads are wide, so the wave reaches out-forward to keep the hand visible. */
const HUNYUAN_WAVE = { armX: 0.5, armZ: 1.85, elbowX: 0.3, elbowZ: 0.55, elbowWobble: 0.3 };

type BoneName =
  | "Body" | "Torso" | "Head"
  | "ArmL" | "ElbowL" | "ArmR" | "ElbowR"
  | "LegL" | "KneeL" | "FootL" | "LegR" | "KneeR" | "FootR";

const BONE_NAMES: BoneName[] = [
  "Body", "Torso", "Head",
  "ArmL", "ElbowL", "ArmR", "ElbowR",
  "LegL", "KneeL", "FootL", "LegR", "KneeR", "FootR",
];

const modelCache = new Map<HunyuanModelKind, Promise<GLTF>>();

function loadModel(kind: HunyuanModelKind): Promise<GLTF> {
  let pending = modelCache.get(kind);
  if (!pending) {
    const base = (import.meta as unknown as { env?: { BASE_URL?: string } }).env?.BASE_URL || "/";
    pending = new GLTFLoader().loadAsync(`${base}assets/models/little-us-${kind}.glb`);
    // Let a failed load be retried on the next request.
    pending.catch(() => modelCache.delete(kind));
    modelCache.set(kind, pending);
  }
  return pending;
}

interface RigState {
  inner: THREE.Group;
  bones: Record<BoneName, THREE.Bone>;
  bodyRestY: number;
}

export function createHunyuanCharacterRig(
  kind: HunyuanModelKind,
  lookInput?: Partial<CharacterLook> | null,
  _equipped: EquippedGift[] = [],
): CharacterRig {
  const look = lookInput || {};
  const bodyScale = look.bodyType === "petite" ? 0.9 : look.bodyType === "tall" ? 1.1 : 1.0;
  const height = TARGET_HEIGHT * bodyScale;

  const root = new THREE.Group();
  root.name = `hunyuan-${kind}`;
  const inner = new THREE.Group();
  inner.name = "model";
  // Scaling lives on the inner group so callers may freely set `root.scale`.
  inner.scale.setScalar(bodyScale);
  root.add(inner);

  const animator = createPoseAnimator({ wave: HUNYUAN_WAVE });
  let state: RigState | null = null;
  let disposed = false;

  const applyPose = (): void => {
    const s = state;
    if (!s) return;
    const pose = animator.pose;
    const b = s.bones;
    b.Body.position.y = s.bodyRestY + pose.bodyY + pose.jumpY;
    b.Body.rotation.z = pose.bodyRZ;
    b.Torso.rotation.set(pose.torsoRX, pose.torsoRY, pose.torsoRZ);
    b.Head.rotation.set(pose.headRX, pose.headRY, pose.headRZ);
    b.ArmL.rotation.set(pose.armLx, pose.armLy, pose.armLz + BIND_ARM);
    b.ArmR.rotation.set(pose.armRx, pose.armRy, pose.armRz - BIND_ARM);
    b.ElbowL.rotation.set(pose.elbowLx, 0, pose.elbowLz);
    b.ElbowR.rotation.set(pose.elbowRx, 0, pose.elbowRz);
    b.LegL.rotation.set(pose.legLx, 0, pose.legLz);
    b.LegR.rotation.set(pose.legRx, 0, pose.legRz);
    b.KneeL.rotation.x = pose.kneeL;
    b.KneeR.rotation.x = pose.kneeR;
    b.FootL.rotation.x = pose.footL;
    b.FootR.rotation.x = pose.footR;
  };

  const update = (anim: CharacterAnimation, time: number, dt: number, speed?: number, turn?: number): void => {
    animator.update(anim, time, dt, speed, turn);
    applyPose();
  };

  loadModel(kind)
    .then((gltf) => {
      if (disposed) return;
      const model = cloneSkeleton(gltf.scene) as THREE.Group;
      const bones = {} as Record<BoneName, THREE.Bone>;
      const found: string[] = [];
      model.traverse((o) => {
        const mesh = o as THREE.SkinnedMesh;
        if (mesh.isMesh) {
          // Own geometry per instance so disposeTree() never frees a shared buffer.
          if (mesh.geometry) mesh.geometry = mesh.geometry.clone();
          mesh.castShadow = true;
          mesh.receiveShadow = false;
          // Skinned bounds are stale once the bones move.
          mesh.frustumCulled = false;
        }
        if ((o as THREE.Bone).isBone) {
          bones[o.name as BoneName] = o as THREE.Bone;
          found.push(o.name);
        }
      });
      const missing = BONE_NAMES.filter((n) => !bones[n]);
      if (missing.length) {
        console.warn(`[hunyuan] ${kind} rig is missing bones: ${missing.join(", ")}`);
        disposeTree(model);
        return;
      }
      const body = bones.Body;
      state = { inner, bones, bodyRestY: body.position.y };
      inner.add(model);
      // Apply the neutral pose right away so the first rendered frame is already posed.
      applyPose();
    })
    .catch((err) => {
      console.warn(`[hunyuan] failed to load ${kind} model`, err);
    });

  update("idle", 0, 0.016);

  return {
    root,
    height,
    update,
    dispose: () => {
      disposed = true;
      state = null;
      disposeTree(root);
    },
  };
}

/**
 * Picks the baked Hunyuan GLB rig for characters that chose the "boy" / "girl" 3D model,
 * otherwise falls back to the procedural classic rig.
 */
export function createCharacterRigForLook(
  lookInput: Partial<CharacterLook> | null | undefined,
  equipped: EquippedGift[] = [],
): CharacterRig {
  const kind = lookInput?.modelKind;
  if (kind === "boy" || kind === "girl") return createHunyuanCharacterRig(kind, lookInput, equipped);
  return createCharacterRig(lookInput, equipped);
}
