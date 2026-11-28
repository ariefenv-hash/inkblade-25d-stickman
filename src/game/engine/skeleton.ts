import {
  BASE_IDLE_POSE,
  DASH_POSE,
  FALL_POSE,
  GUARD_POSE,
  HIT_LAUNCH_POSE,
  HIT_LIGHT_POSE,
  JUMP_UP_POSE,
  KNOCKDOWN_POSE,
  PARRY_POSE,
  VICTORY_POSE,
} from '../data/poses';
import {
  FighterEntity,
  PoseAngles,
  ScarfNode,
  WeaponVisualType,
} from '../types';

export interface SolvedSkeleton {
  pelvis: { x: number; y: number };
  chest: { x: number; y: number };
  neck: { x: number; y: number };
  head: { x: number; y: number };
  shoulderL: { x: number; y: number };
  elbowL: { x: number; y: number };
  handL: { x: number; y: number };
  shoulderR: { x: number; y: number };
  elbowR: { x: number; y: number };
  handR: { x: number; y: number };
  hipL: { x: number; y: number };
  kneeL: { x: number; y: number };
  footL: { x: number; y: number };
  hipR: { x: number; y: number };
  kneeR: { x: number; y: number };
  footR: { x: number; y: number };
  weaponBase: { x: number; y: number };
  weaponTip: { x: number; y: number };
  weaponBaseL?: { x: number; y: number };
  weaponTipL?: { x: number; y: number };
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function easeOutCubic(t: number): number {
  const u = clamp(t, 0, 1);
  return 1 - Math.pow(1 - u, 3);
}

export function easeInOutQuad(t: number): number {
  const u = clamp(t, 0, 1);
  return u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
}

export function lerpPose(a: PoseAngles, b: PoseAngles, t: number): PoseAngles {
  const u = clamp(t, 0, 1);
  return {
    pelvisY: lerp(a.pelvisY, b.pelvisY, u),
    pelvisX: lerp(a.pelvisX, b.pelvisX, u),
    torso: lerp(a.torso, b.torso, u),
    head: lerp(a.head, b.head, u),
    shoulderL: lerp(a.shoulderL, b.shoulderL, u),
    elbowL: lerp(a.elbowL, b.elbowL, u),
    shoulderR: lerp(a.shoulderR, b.shoulderR, u),
    elbowR: lerp(a.elbowR, b.elbowR, u),
    hipL: lerp(a.hipL, b.hipL, u),
    kneeL: lerp(a.kneeL, b.kneeL, u),
    hipR: lerp(a.hipR, b.hipR, u),
    kneeR: lerp(a.kneeR, b.kneeR, u),
    weaponAngle: lerp(a.weaponAngle, b.weaponAngle, u),
    squashX: lerp(a.squashX ?? 1, b.squashX ?? 1, u),
    squashY: lerp(a.squashY ?? 1, b.squashY ?? 1, u),
  };
}

export function computeTargetPose(fighter: FighterEntity): PoseAngles {
  const t = fighter.animTimeMs / 1000;

  if (fighter.state === 'dead' || fighter.state === 'knockdown') {
    return KNOCKDOWN_POSE;
  }

  if (fighter.state === 'getup') {
    const progress = clamp(
      fighter.stateElapsedMs / Math.max(1, fighter.stateDurationMs),
      0,
      1
    );
    return lerpPose(KNOCKDOWN_POSE, BASE_IDLE_POSE, easeOutCubic(progress));
  }

  if (fighter.state === 'victory') {
    const sway = Math.sin(t * 2.4) * 0.04;
    return {
      ...VICTORY_POSE,
      torso: VICTORY_POSE.torso + sway,
    };
  }

  if (fighter.state === 'launched') {
    return HIT_LAUNCH_POSE;
  }

  if (fighter.state === 'hitstun' || fighter.state === 'staggered') {
    const staggerBob = fighter.state === 'staggered' ? Math.sin(t * 9) * 0.12 : 0;
    return {
      ...HIT_LIGHT_POSE,
      torso: HIT_LIGHT_POSE.torso + staggerBob,
    };
  }

  if (fighter.state === 'parry') {
    return PARRY_POSE;
  }

  if (fighter.state === 'guard') {
    return GUARD_POSE;
  }

  if (fighter.state === 'dash') {
    return DASH_POSE;
  }

  if (fighter.state === 'attack' && fighter.currentMove) {
    const move = fighter.currentMove;
    const elapsed = fighter.stateElapsedMs;

    if (elapsed < move.windupMs) {
      const p = easeOutCubic(elapsed / Math.max(1, move.windupMs));
      return lerpPose(BASE_IDLE_POSE, move.poses.windup, p);
    }

    const activeEnd = move.windupMs + move.activeMs;
    if (elapsed < activeEnd) {
      const p = easeOutCubic((elapsed - move.windupMs) / Math.max(1, move.activeMs));
      // For spin moves, oscillate arms/shoulders dynamically
      if (move.id === 'L3' || move.id === 'LLH' || move.id === 'AIR_L' || move.id === 'ULTIMATE') {
        const spin = Math.sin(p * Math.PI * 3);
        const posed = lerpPose(move.poses.windup, move.poses.active, Math.min(1, p * 2.2));
        return {
          ...posed,
          shoulderR: posed.shoulderR + spin * 0.9,
          shoulderL: posed.shoulderL - spin * 0.9,
          torso: posed.torso + spin * 0.25,
        };
      }
      return lerpPose(move.poses.windup, move.poses.active, Math.min(1, p * 1.8));
    }

    const recElapsed = elapsed - activeEnd;
    const p = easeInOutQuad(recElapsed / Math.max(1, move.recoveryMs));
    return lerpPose(move.poses.active, move.poses.follow, p);
  }

  if (fighter.y > 4) {
    return fighter.vy >= 0 ? JUMP_UP_POSE : FALL_POSE;
  }

  const speedMag = Math.hypot(fighter.vx, fighter.vz * 1.2);
  if (fighter.state === 'move' && speedMag > 25) {
    const cycle = t * 11.5;
    const stride = Math.sin(cycle);
    const bounce = Math.abs(Math.cos(cycle)) * 5;
    return {
      pelvisY: -6 + bounce,
      pelvisX: 4,
      torso: 0.34 + Math.sin(cycle * 2) * 0.04,
      head: -0.22,
      shoulderL: -stride * 0.85 + 0.15,
      elbowL: 1.05 + Math.max(0, stride) * 0.35,
      shoulderR: stride * 0.85 + 0.1,
      elbowR: 1.0 + Math.max(0, -stride) * 0.35,
      hipL: stride * 0.95 + 0.15,
      kneeL: -0.55 - Math.max(0, -stride) * 0.85,
      hipR: -stride * 0.95 + 0.15,
      kneeR: -0.55 - Math.max(0, stride) * 0.85,
      weaponAngle: -0.25 + stride * 0.12,
      squashX: 1.03,
      squashY: 0.97,
    };
  }

  // Idle martial breathing
  const breath = Math.sin(t * 3.1);
  return {
    ...BASE_IDLE_POSE,
    pelvisY: BASE_IDLE_POSE.pelvisY + breath * 2.2,
    torso: BASE_IDLE_POSE.torso + breath * 0.03,
    shoulderL: BASE_IDLE_POSE.shoulderL + breath * 0.05,
    shoulderR: BASE_IDLE_POSE.shoulderR - breath * 0.04,
    weaponAngle: BASE_IDLE_POSE.weaponAngle + breath * 0.04,
  };
}

/**
 * Computes screen-projected joint coordinates given screen foot anchor (sx, sy) and scale.
 */
export function solveSkeletonPoints(
  footScreenX: number,
  footScreenY: number,
  facing: 1 | -1,
  scale: number,
  pose: PoseAngles,
  weapon: WeaponVisualType
): SolvedSkeleton {
  const sX = scale * (pose.squashX ?? 1);
  const sY = scale * (pose.squashY ?? 1);

  // Proportions in virtual pixels at scale=1 (total height ~92px)
  const legUpper = 23 * sY;
  const legLower = 23 * sY;
  const torsoLen = 30 * sY;
  const neckLen = 7 * sY;
  const armUpper = 18 * sY;
  const armLower = 17 * sY;

  const basePelvisY = footScreenY - 43 * sY - pose.pelvisY * sY;
  const pelvis = {
    x: footScreenX + pose.pelvisX * facing * sX,
    y: basePelvisY,
  };

  // Spine goes UP (-Y in screen space), tilted forward by pose.torso * facing
  const torsoAngle = pose.torso * facing;
  const chest = {
    x: pelvis.x + Math.sin(torsoAngle) * torsoLen,
    y: pelvis.y - Math.cos(torsoAngle) * torsoLen,
  };

  const neckAngle = torsoAngle + pose.head * 0.4 * facing;
  const neck = {
    x: chest.x + Math.sin(neckAngle) * neckLen,
    y: chest.y - Math.cos(neckAngle) * neckLen,
  };

  const headAngle = torsoAngle + pose.head * facing;
  const head = {
    x: neck.x + Math.sin(headAngle) * (8 * sY),
    y: neck.y - Math.cos(headAngle) * (8 * sY),
  };

  // Limb helper: angle 0 = straight down (+Y), + = forward (+X * facing)
  const limb = (
    origin: { x: number; y: number },
    angle: number,
    len: number
  ) => ({
    x: origin.x + Math.sin(angle * facing) * len,
    y: origin.y + Math.cos(angle * facing) * len,
  });

  // Left & Right shoulders slightly offset for 2.5D depth feel
  const shoulderL = { x: chest.x + 3 * facing * sX, y: chest.y + 3 * sY };
  const shoulderR = { x: chest.x - 3 * facing * sX, y: chest.y + 3 * sY };

  const elbowL = limb(shoulderL, pose.shoulderL, armUpper);
  const handL = limb(elbowL, pose.shoulderL + pose.elbowL, armLower);

  const elbowR = limb(shoulderR, pose.shoulderR, armUpper);
  const handR = limb(elbowR, pose.shoulderR + pose.elbowR, armLower);

  const hipL = { x: pelvis.x + 3 * facing * sX, y: pelvis.y + 2 * sY };
  const hipR = { x: pelvis.x - 3 * facing * sX, y: pelvis.y + 2 * sY };

  const kneeL = limb(hipL, pose.hipL, legUpper);
  const footL = limb(kneeL, pose.hipL + pose.kneeL, legLower);

  const kneeR = limb(hipR, pose.hipR, legUpper);
  const footR = limb(kneeR, pose.hipR + pose.kneeR, legLower);

  // Weapon anchor on main right hand
  const forearmRAngle = pose.shoulderR + pose.elbowR;
  const wAngle = forearmRAngle + pose.weaponAngle;

  let weaponLen = 46 * scale;
  let backTail = 8 * scale;
  if (weapon === 'spear') {
    weaponLen = 68 * scale;
    backTail = 24 * scale;
  } else if (weapon === 'greatsword') {
    weaponLen = 60 * scale;
    backTail = 12 * scale;
  } else if (weapon === 'daggers_scythe') {
    weaponLen = 26 * scale;
    backTail = 6 * scale;
  } else if (weapon === 'gauntlets' || weapon === 'none') {
    weaponLen = 10 * scale;
    backTail = 0;
  }

  const weaponBase = {
    x: handR.x - Math.sin(wAngle * facing) * backTail,
    y: handR.y - Math.cos(wAngle * facing) * backTail,
  };
  const weaponTip = {
    x: handR.x + Math.sin(wAngle * facing) * weaponLen,
    y: handR.y + Math.cos(wAngle * facing) * weaponLen,
  };

  let weaponBaseL: { x: number; y: number } | undefined;
  let weaponTipL: { x: number; y: number } | undefined;
  if (weapon === 'daggers_scythe') {
    const forearmLAngle = pose.shoulderL + pose.elbowL + 0.25;
    weaponBaseL = {
      x: handL.x - Math.sin(forearmLAngle * facing) * (5 * scale),
      y: handL.y - Math.cos(forearmLAngle * facing) * (5 * scale),
    };
    weaponTipL = {
      x: handL.x + Math.sin(forearmLAngle * facing) * (24 * scale),
      y: handL.y + Math.cos(forearmLAngle * facing) * (24 * scale),
    };
  }

  return {
    pelvis,
    chest,
    neck,
    head,
    shoulderL,
    elbowL,
    handL,
    shoulderR,
    elbowR,
    handR,
    hipL,
    kneeL,
    footL,
    hipR,
    kneeR,
    footR,
    weaponBase,
    weaponTip,
    weaponBaseL,
    weaponTipL,
  };
}

export function createScarfNodes(x: number, y: number, count = 5): ScarfNode[] {
  const nodes: ScarfNode[] = [];
  for (let i = 0; i < count; i++) {
    nodes.push({ x: x - i * 8, y: y + i * 2, oldX: x - i * 8, oldY: y + i * 2 });
  }
  return nodes;
}

export function updateScarfPhysics(
  nodes: ScarfNode[],
  anchorX: number,
  anchorY: number,
  facing: 1 | -1,
  windX: number,
  dtSec: number
) {
  if (nodes.length === 0) return;

  nodes[0].x = anchorX;
  nodes[0].y = anchorY;
  nodes[0].oldX = anchorX;
  nodes[0].oldY = anchorY;

  const damping = 0.86;
  const gravity = 420 * dtSec * dtSec;
  const flutter = (-facing * 260 + windX) * dtSec * dtSec;

  for (let i = 1; i < nodes.length; i++) {
    const n = nodes[i];
    const vx = (n.x - n.oldX) * damping;
    const vy = (n.y - n.oldY) * damping;
    n.oldX = n.x;
    n.oldY = n.y;
    n.x += vx + flutter;
    n.y += vy + gravity;
  }

  const segLen = 9.5;
  for (let iter = 0; iter < 3; iter++) {
    nodes[0].x = anchorX;
    nodes[0].y = anchorY;
    for (let i = 0; i < nodes.length - 1; i++) {
      const a = nodes[i];
      const b = nodes[i + 1];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy) || 0.001;
      const diff = (dist - segLen) / dist;
      if (i === 0) {
        b.x -= dx * diff;
        b.y -= dy * diff;
      } else {
        a.x += dx * diff * 0.45;
        a.y += dy * diff * 0.45;
        b.x -= dx * diff * 0.55;
        b.y -= dy * diff * 0.55;
      }
    }
  }
}
