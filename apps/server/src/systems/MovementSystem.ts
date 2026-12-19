import { clamp, clampToWorld, WORLD_BOUNDS } from "@little-us/shared";

const ALLOWED_ANIMATIONS = new Set(["idle", "walk", "run", "sit", "wave", "dance", "hug", "hold_hands", "kiss", "jump", "happy", "sad", "sleep", "interact"]);
const MAX_SPEED = 9.5; // units per second — faster than running speed, rejects teleports

export interface MoveInput {
  x: number;
  y?: number;
  z: number;
  rotation: number;
  animation?: string;
}

export interface MoveResult {
  x: number;
  z: number;
  rotation: number;
  animation: string;
  moved: boolean;
}

/**
 * Server-authoritative movement validation. Clamps to world bounds and rejects
 * impossible speed jumps; animation names are whitelisted.
 */
export function validateMove(
  prev: { x: number; z: number; lastMoveAt: number },
  input: MoveInput,
  now: number,
): MoveResult {
  const rawX = Number(input?.x);
  const rawZ = Number(input?.z);
  if (!Number.isFinite(rawX) || !Number.isFinite(rawZ)) {
    return { x: prev.x, z: prev.z, rotation: 0, animation: "idle", moved: false };
  }
  const target = clampToWorld(rawX, rawZ);
  const elapsed = clamp((now - prev.lastMoveAt) / 1000, 0.06, 0.6);
  const maxDist = MAX_SPEED * elapsed + 0.45;
  let dx = target.x - prev.x;
  let dz = target.z - prev.z;
  const dist = Math.hypot(dx, dz);
  if (dist > maxDist) {
    dx = (dx / dist) * maxDist;
    dz = (dz / dist) * maxDist;
  }
  const nm = Math.hypot(dx, dz);
  const x = clamp(prev.x + dx, WORLD_BOUNDS.minX, WORLD_BOUNDS.maxX);
  const z = clamp(prev.z + dz, WORLD_BOUNDS.minZ, WORLD_BOUNDS.maxZ);
  const rotation = Number.isFinite(Number(input.rotation)) ? normalizeAngle(Number(input.rotation)) : 0;
  let animation = typeof input.animation === "string" && ALLOWED_ANIMATIONS.has(input.animation) ? input.animation : "idle";
  if (nm > 0.02) animation = animation === "run" ? "run" : "walk";
  else if (animation === "walk" || animation === "run") animation = "idle";
  return { x, z, rotation, animation, moved: nm > 0.005 };
}

export function normalizeAngle(angle: number): number {
  const twoPi = Math.PI * 2;
  let a = angle % twoPi;
  if (a > Math.PI) a -= twoPi;
  if (a < -Math.PI) a += twoPi;
  return a;
}
