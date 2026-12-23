import type { CharacterAnimation } from "@little-us/types";

/**
 * Shared blend-driven character pose generator.
 *
 * Produces the same angle/offset set for every rig implementation (the procedural classic
 * rig and the Hunyuan GLB rigs), so both look and move consistently across the game.
 * Angles are expressed around the character's local axes: feet on y = 0, facing +z.
 */
export interface CharacterPose {
  armLx: number; armRx: number; armLz: number; armRz: number; armLy: number; armRy: number;
  elbowLx: number; elbowRx: number; elbowLz: number; elbowRz: number;
  legLx: number; legRx: number; legLz: number; legRz: number; kneeL: number; kneeR: number; footL: number; footR: number;
  bodyY: number; jumpY: number; bodyRZ: number;
  torsoRX: number; torsoRY: number; torsoRZ: number;
  headRX: number; headRY: number; headRZ: number;
}

export const REST_ARM_Z = 0.17;
export const WALK_STRIDE = 1.85;
export const RUN_STRIDE = 2.6;

/**
 * Per-rig tuning for the raised-hand wave. Rigs with a proportionally larger head and shorter
 * arms (the chibi GLB models) need the arm more to the side and tilted forward so the hand
 * clears the head instead of disappearing behind it.
 */
export interface WaveProfile {
  armX: number;
  armZ: number;
  armWobble: number;
  elbowX: number;
  elbowZ: number;
  elbowWobble: number;
}

export const DEFAULT_WAVE: WaveProfile = {
  armX: -0.2,
  armZ: 2.35,
  armWobble: 0.16,
  elbowX: -0.3,
  elbowZ: 0.35,
  elbowWobble: 0.38,
};

export interface PoseAnimatorOptions {
  wave?: Partial<WaveProfile>;
}

function clampNum(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

export interface PoseAnimator {
  /** Latest smoothed pose (mutated in place on every update). */
  pose: CharacterPose;
  update: (anim: CharacterAnimation, time: number, dt: number, speed?: number, turn?: number) => CharacterPose;
}

export function createPoseAnimator(options: PoseAnimatorOptions = {}): PoseAnimator {
  const wave: WaveProfile = { ...DEFAULT_WAVE, ...options.wave };
  const neutral = (): CharacterPose => ({
    armLx: 0, armRx: 0, armLz: -REST_ARM_Z, armRz: REST_ARM_Z, armLy: 0, armRy: 0,
    elbowLx: -0.13, elbowRx: -0.13, elbowLz: 0, elbowRz: 0,
    legLx: 0, legRx: 0, legLz: 0, legRz: 0, kneeL: 0.04, kneeR: 0.04, footL: 0, footR: 0,
    bodyY: 0, jumpY: 0, bodyRZ: 0,
    torsoRX: 0, torsoRY: 0, torsoRZ: 0,
    headRX: 0, headRY: 0, headRZ: 0,
  });
  const pose = neutral();
  const target = neutral();
  let phase = 0;
  let animTime = 0;
  let lastAnim: CharacterAnimation | null = null;

  const update = (anim: CharacterAnimation, time: number, dt: number, speed?: number, turn?: number): CharacterPose => {
    const d = clampNum(Number.isFinite(dt) ? dt : 0.016, 0.001, 0.05);
    if (anim !== lastAnim) {
      lastAnim = anim;
      animTime = 0;
    }
    animTime += d;
    Object.assign(target, neutral());
    const nominal = anim === "run" ? 5.4 : 2.9;
    const effSpeed = speed && speed > 0.05 ? speed : nominal;
    let speedFactor = 0;

    switch (anim) {
      case "walk":
      case "run": {
        const run = anim === "run";
        const stride = run ? RUN_STRIDE : WALK_STRIDE;
        speedFactor = clampNum(effSpeed / nominal, 0.45, 1.25);
        phase += (effSpeed / stride) * Math.PI * 2 * d;
        const s = Math.sin(phase);
        const c = Math.cos(phase);
        const legAmp = (run ? 0.84 : 0.5) * clampNum(speedFactor, 0.72, 1.08);
        target.legLx = -s * legAmp;
        target.legRx = s * legAmp;
        const kneeAmp = (run ? 1.34 : 0.84) * speedFactor;
        const kneeBase = run ? 0.22 : 0.07;
        target.kneeL = kneeBase + Math.max(0, c) * kneeAmp;
        target.kneeR = kneeBase + Math.max(0, -c) * kneeAmp;
        const armAmp = (run ? 0.82 : 0.48) * clampNum(speedFactor, 0.75, 1.08);
        target.armLx = s * armAmp;
        target.armRx = -s * armAmp;
        target.armLz = -REST_ARM_Z - (run ? 0.06 : 0.005);
        target.armRz = REST_ARM_Z + (run ? 0.06 : 0.005);
        target.elbowLx = -(run ? 1.18 : 0.22) - Math.max(0, s) * 0.14;
        target.elbowRx = -(run ? 1.18 : 0.22) - Math.max(0, -s) * 0.14;
        target.torsoRX = run ? 0.2 : 0.055;
        target.torsoRY = s * (run ? 0.1 : 0.06);
        target.torsoRZ = -s * (run ? 0.03 : 0.015);
        target.bodyRZ = -s * 0.024;
        target.headRX = run ? -0.1 : -0.02;
        target.headRY = -s * 0.04;
        target.headRZ = s * 0.02;
        const drop = 0.52 * (1 - Math.cos(legAmp * s));
        target.bodyY = run ? -drop * 0.55 + 0.03 : -drop + 0.006;
        target.jumpY = run ? Math.max(0, -Math.cos(phase * 2)) * 0.035 : 0;
        target.footL = -(target.legLx + target.kneeL) * 0.48;
        target.footR = -(target.legRx + target.kneeR) * 0.48;
        break;
      }
      case "sit": {
        target.bodyY = -0.275 + Math.sin(time * 2.0) * 0.006;
        target.legLx = -1.45;
        target.legRx = -1.45;
        target.legLz = -0.06;
        target.legRz = 0.06;
        target.kneeL = 1.36;
        target.kneeR = 1.36;
        target.footL = 0.05;
        target.footR = 0.05;
        target.torsoRX = 0.05 + Math.sin(time * 2.0) * 0.01;
        target.torsoRY = Math.sin(time * 0.5) * 0.04;
        target.armLx = -0.42 + Math.sin(time * 2.0) * 0.015;
        target.armRx = -0.42 - Math.sin(time * 2.0) * 0.015;
        target.armLz = -0.03;
        target.armRz = 0.03;
        target.elbowLx = -0.95;
        target.elbowRx = -0.95;
        target.headRX = 0.02 + Math.sin(time * 1.0) * 0.015;
        target.headRY = Math.sin(time * 0.6) * 0.1;
        target.headRZ = Math.sin(time * 0.5) * 0.025;
        break;
      }
      case "wave": {
        const w = Math.sin(time * 9.5);
        target.armRx = wave.armX;
        target.armRz = wave.armZ + w * wave.armWobble;
        target.elbowRx = wave.elbowX;
        target.elbowRz = wave.elbowZ + Math.sin(time * 9.5 + 0.6) * wave.elbowWobble;
        target.armLx = 0.1;
        target.armLz = -0.28;
        target.elbowLx = -0.55;
        target.bodyRZ = Math.sin(time * 4.75) * 0.025;
        target.bodyY = Math.abs(Math.sin(time * 4.75)) * 0.018;
        target.torsoRZ = Math.sin(time * 4.75) * 0.04;
        target.torsoRY = Math.sin(time * 2.6) * 0.04;
        target.headRZ = 0.06 + Math.sin(time * 4.75) * 0.03;
        target.headRY = Math.sin(time * 2.6) * 0.06;
        target.headRX = -0.03 + Math.sin(time * 2.4) * 0.02;
        break;
      }
      case "dance": {
        const s = Math.sin(time * 6.4);
        const b = Math.abs(Math.sin(time * 6.4));
        target.bodyY = b * 0.065;
        target.bodyRZ = s * 0.09;
        target.torsoRZ = s * 0.06;
        target.torsoRY = Math.sin(time * 3.2) * 0.14;
        target.armLz = -2.05 + s * 0.42;
        target.armRz = 2.05 + s * 0.42;
        target.armLx = -0.25;
        target.armRx = -0.25;
        target.elbowLx = -0.55 + s * 0.22;
        target.elbowRx = -0.55 + s * 0.22;
        target.elbowLz = 0.25;
        target.elbowRz = -0.25;
        target.legLx = -0.12 - Math.max(0, s) * 0.22;
        target.legRx = -0.12 - Math.max(0, -s) * 0.22;
        target.kneeL = 0.12 + Math.max(0, s) * 0.38;
        target.kneeR = 0.12 + Math.max(0, -s) * 0.38;
        target.footL = -0.08;
        target.footR = -0.08;
        target.headRZ = -s * 0.08;
        target.headRY = s * 0.15;
        target.headRX = -0.03 + b * 0.03;
        break;
      }
      case "hug": {
        target.armLx = -1.25;
        target.armRx = -1.25;
        target.armLz = 0.3;
        target.armRz = -0.3;
        target.elbowLx = -0.35;
        target.elbowRx = -0.35;
        target.elbowLz = 0.35;
        target.elbowRz = -0.35;
        target.torsoRX = 0.1;
        target.bodyY = Math.sin(time * 2.2) * 0.011 - 0.01;
        target.headRX = 0.08;
        target.headRZ = Math.sin(time * 1.5) * 0.07;
        target.headRY = Math.sin(time * 1.1) * 0.04;
        target.kneeL = 0.08;
        target.kneeR = 0.08;
        break;
      }
      case "hold_hands": {
        const s = Math.sin(time * 4.5);
        target.armLx = -1.08 + s * 0.06;
        target.armRx = -1.08 - s * 0.06;
        target.armLz = 0.26;
        target.armRz = -0.26;
        target.elbowLx = -0.24;
        target.elbowRx = -0.24;
        target.bodyY = Math.abs(s) * 0.014;
        target.bodyRZ = s * 0.025;
        target.torsoRX = 0.02;
        target.headRY = Math.sin(time * 1.2) * 0.08;
        target.headRZ = -s * 0.03;
        target.kneeL = 0.08;
        target.kneeR = 0.08;
        break;
      }
      case "kiss": {
        target.armLx = 0.5;
        target.armRx = 0.5;
        target.armLz = 0.3;
        target.armRz = -0.3;
        target.elbowLx = -0.4;
        target.elbowRx = -0.4;
        target.torsoRX = 0.2;
        target.headRX = 0.15;
        target.headRZ = Math.sin(time * 2) * 0.03;
        target.bodyY = Math.sin(time * 2.4) * 0.008;
        target.kneeL = 0.12;
        target.kneeR = 0.12;
        break;
      }
      case "jump": {
        const u = (animTime % 0.95) / 0.95;
        const air = u > 0.18 && u < 0.82 ? Math.sin(((u - 0.18) / 0.64) * Math.PI) : 0;
        const crouch = u <= 0.18 ? Math.sin((u / 0.18) * Math.PI * 0.5) : u >= 0.82 ? Math.sin(((1 - u) / 0.18) * Math.PI * 0.5) : 0;
        target.jumpY = air * 0.44;
        target.bodyY = -crouch * 0.09 + air * 0.02;
        target.kneeL = 0.12 + crouch * 1.15 + air * 0.55;
        target.kneeR = target.kneeL;
        target.legLx = -crouch * 0.55 - air * 0.2;
        target.legRx = target.legLx;
        target.footL = -crouch * 0.35 + air * 0.25;
        target.footR = target.footL;
        target.armLx = air * -0.8 + crouch * 0.5;
        target.armRx = target.armLx;
        target.armLz = -REST_ARM_Z - air * 2.0;
        target.armRz = REST_ARM_Z + air * 2.0;
        target.elbowLx = -0.25 - crouch * 0.3;
        target.elbowRx = target.elbowLx;
        target.torsoRX = 0.18 * crouch + 0.05;
        target.headRX = -0.06 * air;
        break;
      }
      case "happy": {
        const w = animTime * 9.5;
        const s = Math.sin(w);
        const bounce = Math.abs(s);
        target.jumpY = Math.max(0, Math.sin(w)) * 0.085;
        target.bodyY = bounce * 0.045 - 0.02;
        target.armLz = -2.15 + s * 0.18;
        target.armRz = 2.15 + s * 0.18;
        target.armLx = -0.35;
        target.armRx = -0.35;
        target.elbowLx = -0.35 - bounce * 0.3;
        target.elbowRx = target.elbowLx;
        target.elbowLz = 0.35;
        target.elbowRz = -0.35;
        target.bodyRZ = s * 0.055;
        target.torsoRY = s * 0.08;
        target.torsoRZ = s * 0.035;
        target.headRZ = -s * 0.07;
        target.headRX = -0.06;
        target.kneeL = 0.1 + bounce * 0.3;
        target.kneeR = target.kneeL;
        target.legLx = -0.08;
        target.legRx = -0.08;
        target.footL = -bounce * 0.1;
        target.footR = target.footL;
        break;
      }
      case "sad": {
        const br = Math.sin(time * 1.4);
        target.bodyY = -0.055 + br * 0.008;
        target.torsoRX = 0.2 + br * 0.012;
        target.torsoRZ = Math.sin(time * 0.6) * 0.02;
        target.headRX = 0.22 + br * 0.02;
        target.headRY = Math.sin(time * 0.4) * 0.07;
        target.headRZ = Math.sin(time * 0.55) * 0.035;
        target.armLx = -0.1;
        target.armRx = -0.1;
        target.armLz = -0.08;
        target.armRz = 0.08;
        target.elbowLx = -0.28;
        target.elbowRx = -0.28;
        target.kneeL = 0.16;
        target.kneeR = 0.16;
        target.legLx = -0.05;
        target.legRx = -0.05;
        target.footL = -0.03;
        target.footR = -0.03;
        break;
      }
      case "sleep": {
        const br = Math.sin(time * 1.15);
        target.bodyY = -0.09 + br * 0.012;
        target.torsoRX = 0.12 + br * 0.015;
        target.torsoRZ = Math.sin(time * 0.45) * 0.03;
        target.headRX = 0.2 + br * 0.02;
        target.headRY = 0.06;
        target.headRZ = 0.2 + Math.sin(time * 0.7) * 0.03;
        target.armLz = -REST_ARM_Z + 0.05;
        target.armRz = REST_ARM_Z - 0.05;
        target.elbowLx = -0.2;
        target.elbowRx = -0.2;
        target.kneeL = 0.18;
        target.kneeR = 0.18;
        target.legLx = 0.02;
        target.legRx = 0.02;
        break;
      }
      case "interact":
      default: {
        if (anim === "interact") {
          const cyc = Math.sin((animTime * Math.PI * 2) / 1.1);
          target.bodyY = -0.035 + Math.sin(animTime * 8) * 0.008;
          target.torsoRX = 0.22 + cyc * 0.04;
          target.torsoRY = cyc * 0.04;
          target.headRX = 0.16 + cyc * 0.03;
          target.headRY = 0.06 * Math.sin(animTime * 3);
          target.armRx = -1.15 + cyc * 0.14;
          target.armRz = 0.05;
          target.elbowRx = -0.25 - cyc * 0.18;
          target.armLx = -0.35 + cyc * 0.05;
          target.armLz = -0.28;
          target.elbowLx = -0.65;
          target.kneeL = 0.16;
          target.kneeR = 0.16;
          target.legLx = -0.08;
          target.legRx = -0.08;
          target.footL = -0.02;
          target.footR = -0.02;
        } else {
          target.bodyY = Math.sin(time * 2.1) * 0.011;
          target.torsoRX = Math.sin(time * 1.05) * 0.012;
          target.torsoRZ = Math.sin(time * 0.9) * 0.018;
          target.torsoRY = Math.sin(time * 0.5) * 0.035;
          target.armLx = Math.sin(time * 1.05) * 0.03;
          target.armRx = -Math.sin(time * 1.05) * 0.03;
          target.armLz = -REST_ARM_Z - Math.sin(time * 2.1 + 0.4) * 0.03;
          target.armRz = REST_ARM_Z + Math.sin(time * 2.1 + 0.4) * 0.03;
          target.elbowLx = -0.14 - Math.sin(time * 2.1) * 0.03;
          target.elbowRx = -0.14 - Math.sin(time * 2.1) * 0.03;
          target.headRY = Math.sin(time * 0.52) * 0.12 + Math.sin(time * 0.21 + 1) * 0.06;
          target.headRZ = Math.sin(time * 0.7) * 0.03;
          target.headRX = Math.sin(time * 0.45) * 0.025;
        }
        break;
      }
    }

    const moving = anim === "walk" || anim === "run";
    const kLimb = 1 - Math.exp(-(moving ? 20 : 15) * d);
    const kSlow = 1 - Math.exp(-11 * d);
    const kJump = 1 - Math.exp(-24 * d);
    pose.armLx += (target.armLx - pose.armLx) * kLimb;
    pose.armRx += (target.armRx - pose.armRx) * kLimb;
    pose.armLz += (target.armLz - pose.armLz) * kLimb;
    pose.armRz += (target.armRz - pose.armRz) * kLimb;
    pose.elbowLx += (target.elbowLx - pose.elbowLx) * kLimb;
    pose.elbowRx += (target.elbowRx - pose.elbowRx) * kLimb;
    pose.elbowLz += (target.elbowLz - pose.elbowLz) * kLimb;
    pose.elbowRz += (target.elbowRz - pose.elbowRz) * kLimb;
    pose.legLx += (target.legLx - pose.legLx) * kLimb;
    pose.legRx += (target.legRx - pose.legRx) * kLimb;
    pose.legLz += (target.legLz - pose.legLz) * kLimb;
    pose.legRz += (target.legRz - pose.legRz) * kLimb;
    pose.kneeL += (target.kneeL - pose.kneeL) * kLimb;
    pose.kneeR += (target.kneeR - pose.kneeR) * kLimb;
    pose.footL += (target.footL - pose.footL) * kLimb;
    pose.footR += (target.footR - pose.footR) * kLimb;
    const kBody = moving ? kLimb : kSlow;
    pose.bodyY += (target.bodyY - pose.bodyY) * kBody;
    pose.jumpY += (target.jumpY - pose.jumpY) * kJump;
    pose.bodyRZ += (target.bodyRZ - pose.bodyRZ) * (moving ? kLimb : kSlow);
    pose.torsoRX += (target.torsoRX - pose.torsoRX) * kSlow;
    pose.torsoRY += (target.torsoRY - pose.torsoRY) * (moving ? kLimb : kSlow);
    pose.torsoRZ += (target.torsoRZ - pose.torsoRZ) * kSlow;
    pose.headRX += (target.headRX - pose.headRX) * kSlow;
    pose.headRY += (target.headRY - pose.headRY) * kSlow;
    pose.headRZ += (target.headRZ - pose.headRZ) * kSlow;
    void speedFactor;
    void turn;
    return pose;
  };

  return { pose, update };
}
