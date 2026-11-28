import { getClassDef } from '../data/classes';
import {
  AfterimageGhost,
  ArenaCamera,
  ArenaThemeId,
  FighterEntity,
  FloatingTextEntity,
  ParticleEntity,
  ProjectileEntity,
  WeaponVisualType,
} from '../types';
import { drawHighDetailFighterModel } from './characterModel';
import { clamp, solveSkeletonPoints } from './skeleton';

export const ARENA_MIN_X = -680;
export const ARENA_MAX_X = 680;
export const ARENA_MIN_Z = -130;
export const ARENA_MAX_Z = 150;

export interface ProjectedPoint {
  sx: number;
  sy: number;
  scale: number;
  floorY: number;
}

export function project25D(
  x: number,
  y: number,
  z: number,
  cam: ArenaCamera,
  viewW: number,
  viewH: number
): ProjectedPoint {
  const depthRatio = clamp(
    (z - ARENA_MIN_Z) / (ARENA_MAX_Z - ARENA_MIN_Z),
    0,
    1
  );
  // Perspective scale factor from far lane (0.84) to near lane (1.14)
  const perspScale = (0.84 + depthRatio * 0.3) * cam.zoom;
  const horizonY = viewH * 0.58;
  const laneSpanY = viewH * 0.27;
  const floorY = horizonY + depthRatio * laneSpanY - cam.y + cam.shakeY;

  const baseScale = Math.min(viewW / 1280, viewH / 720);
  const unitScale = Math.max(0.62, Math.min(1.25, baseScale)) * perspScale;

  const sx = viewW * 0.5 + (x - cam.x) * unitScale + cam.shakeX;
  const sy = floorY - y * unitScale;

  return { sx, sy, scale: unitScale, floorY };
}

export interface RenderSceneInput {
  ctx: CanvasRenderingContext2D;
  viewW: number;
  viewH: number;
  theme: ArenaThemeId;
  timeMs: number;
  camera: ArenaCamera;
  fighters: FighterEntity[];
  projectiles: ProjectileEntity[];
  particles: ParticleEntity[];
  floatingTexts: FloatingTextEntity[];
}

export function renderArenaScene(input: RenderSceneInput) {
  const {
    ctx,
    viewW,
    viewH,
    theme,
    timeMs,
    camera,
    fighters,
    projectiles,
    particles,
    floatingTexts,
  } = input;

  ctx.save();

  // 1. Sky & Parallax Backdrop
  drawBackdrop(ctx, viewW, viewH, theme, timeMs, camera);

  // 2. 2.5D Perspective Floor Plane
  drawPerspectiveFloor(ctx, viewW, viewH, theme, timeMs, camera);

  // 3. Ground Shadows for all fighters & projectiles
  for (const f of fighters) {
    if (f.state === 'dead' && f.stateElapsedMs > 1200) continue;
    drawShadow(ctx, f.x, f.y, f.z, 34, camera, viewW, viewH);
  }
  for (const p of projectiles) {
    drawShadow(ctx, p.x, p.y, p.z, 18, camera, viewW, viewH);
  }

  // 4. Depth-Sort Fighters & Projectiles by Z (far to near)
  type Drawable =
    | { kind: 'fighter'; z: number; fighter: FighterEntity }
    | { kind: 'projectile'; z: number; proj: ProjectileEntity };

  const drawables: Drawable[] = [
    ...fighters.map((fighter) => ({ kind: 'fighter' as const, z: fighter.z, fighter })),
    ...projectiles.map((proj) => ({ kind: 'projectile' as const, z: proj.z, proj })),
  ];
  drawables.sort((a, b) => a.z - b.z);

  for (const item of drawables) {
    if (item.kind === 'fighter') {
      drawAfterimages(ctx, item.fighter.afterimages, camera, viewW, viewH);
      drawFighter(ctx, item.fighter, camera, viewW, viewH, timeMs);
    } else {
      drawProjectile(ctx, item.proj, camera, viewW, viewH, timeMs);
    }
  }

  // 5. Combat Particles (sparks, shockwave rings, slashes)
  drawParticles(ctx, particles, camera, viewW, viewH);

  // 6. Floating Damage & Callouts
  drawFloatingTexts(ctx, floatingTexts, camera, viewW, viewH);

  // 7. Screen-wide Ultimate / Parry Flash Overlay
  if (camera.flashAlpha > 0.01) {
    ctx.fillStyle = camera.flashColor;
    ctx.globalAlpha = camera.flashAlpha;
    ctx.fillRect(0, 0, viewW, viewH);
    ctx.globalAlpha = 1;
  }

  ctx.restore();
}

function drawBackdrop(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  theme: ArenaThemeId,
  timeMs: number,
  cam: ArenaCamera
) {
  const skyGrad = ctx.createLinearGradient(0, 0, 0, h * 0.65);

  if (theme === 'bamboo') {
    skyGrad.addColorStop(0, '#091518');
    skyGrad.addColorStop(0.55, '#12292d');
    skyGrad.addColorStop(1, '#1d3c3b');
  } else if (theme === 'bridge') {
    skyGrad.addColorStop(0, '#070b14');
    skyGrad.addColorStop(0.55, '#111b2e');
    skyGrad.addColorStop(1, '#1e2c44');
  } else if (theme === 'ramparts') {
    skyGrad.addColorStop(0, '#180c0d');
    skyGrad.addColorStop(0.5, '#331715');
    skyGrad.addColorStop(1, '#512217');
  } else if (theme === 'altar') {
    skyGrad.addColorStop(0, '#090714');
    skyGrad.addColorStop(0.55, '#1a1230');
    skyGrad.addColorStop(1, '#2b1b47');
  } else {
    skyGrad.addColorStop(0, '#090b10');
    skyGrad.addColorStop(0.5, '#1b1620');
    skyGrad.addColorStop(1, '#311a26');
  }

  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, w, h);

  // Celestial Moon / Sun disc with atmospheric halo
  const sunX = w * 0.5 - cam.x * 0.06;
  const sunY = h * 0.24;
  const sunR = Math.min(w, h) * 0.13;
  ctx.save();
  const halo = ctx.createRadialGradient(sunX, sunY, sunR * 0.5, sunX, sunY, sunR * 2.2);
  if (theme === 'bamboo') {
    halo.addColorStop(0, 'rgba(226, 245, 236, 0.22)');
  } else if (theme === 'bridge') {
    halo.addColorStop(0, 'rgba(226, 232, 240, 0.28)');
  } else if (theme === 'ramparts') {
    halo.addColorStop(0, 'rgba(251, 146, 60, 0.3)');
  } else if (theme === 'altar') {
    halo.addColorStop(0, 'rgba(192, 132, 252, 0.24)');
  } else {
    halo.addColorStop(0, 'rgba(244, 63, 94, 0.28)');
  }
  halo.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(sunX, sunY, sunR * 2.2, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle =
    theme === 'ramparts'
      ? 'rgba(253, 186, 116, 0.22)'
      : theme === 'summit'
      ? 'rgba(251, 113, 133, 0.22)'
      : 'rgba(241, 245, 249, 0.18)';
  ctx.beginPath();
  ctx.arc(sunX, sunY, sunR, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Distant Ink Mountain Silhouettes (Parallax Layer 1)
  const horizonY = h * 0.58 - cam.y + cam.shakeY;
  ctx.save();
  ctx.fillStyle =
    theme === 'ramparts'
      ? 'rgba(28, 12, 12, 0.68)'
      : theme === 'altar'
      ? 'rgba(14, 10, 26, 0.72)'
      : 'rgba(8, 14, 22, 0.68)';
  ctx.beginPath();
  ctx.moveTo(0, horizonY);
  for (let i = -2; i <= 10; i++) {
    const px = (i * w) / 8 - ((cam.x * 0.14) % (w / 4));
    const peak =
      h * 0.17 +
      Math.sin(i * 1.9 + 1) * (h * 0.06) +
      Math.cos(i * 3.1) * (h * 0.035);
    ctx.lineTo(px, horizonY - peak);
  }
  ctx.lineTo(w, horizonY);
  ctx.closePath();
  ctx.fill();

  // Theme-specific Midground Architectural / Organic Silhouettes (Parallax Layer 2)
  if (theme === 'bamboo') {
    for (let i = -3; i <= 13; i++) {
      const bx = (i * w) / 10 - cam.x * 0.28;
      const sway = Math.sin(timeMs * 0.0014 + i) * 8;
      ctx.strokeStyle = i % 2 === 0 ? 'rgba(22, 65, 58, 0.68)' : 'rgba(15, 44, 41, 0.52)';
      ctx.lineWidth = i % 2 === 0 ? 7.5 : 4.5;
      ctx.beginPath();
      ctx.moveTo(bx, horizonY);
      ctx.quadraticCurveTo(bx + sway * 0.5, horizonY - h * 0.25, bx + sway, 0);
      ctx.stroke();
    }
    // Stone Lanterns along back arena edge
    for (const lx of [-420, 420]) {
      const lp = project25D(lx, 0, ARENA_MIN_Z - 6, cam, w, h);
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(lp.sx - 6 * lp.scale, lp.sy - 54 * lp.scale, 12 * lp.scale, 54 * lp.scale);
      ctx.fillRect(lp.sx - 12 * lp.scale, lp.sy - 62 * lp.scale, 24 * lp.scale, 10 * lp.scale);
      ctx.fillStyle = 'rgba(251, 191, 36, 0.8)';
      ctx.fillRect(lp.sx - 5 * lp.scale, lp.sy - 52 * lp.scale, 10 * lp.scale, 9 * lp.scale);
    }
  } else if (theme === 'bridge') {
    ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
    for (let i = -2; i <= 8; i++) {
      const px = (i * w) / 6 - cam.x * 0.3;
      ctx.fillRect(px - 8, horizonY - 62, 16, 62);
      ctx.fillRect(px - 14, horizonY - 68, 28, 8);
    }
    ctx.fillRect(0, horizonY - 38, w, 6);
  } else if (theme === 'ramparts') {
    ctx.fillStyle = 'rgba(24, 10, 10, 0.84)';
    for (let i = -2; i <= 12; i++) {
      const px = (i * w) / 10 - cam.x * 0.32;
      ctx.fillRect(px, horizonY - 48, w / 16, 48);
    }
    ctx.fillRect(0, horizonY - 22, w, 24);
    // Glowing fire braziers
    for (const bx of [-450, 0, 450]) {
      const bp = project25D(bx, 0, ARENA_MIN_Z - 4, cam, w, h);
      const flicker = 0.85 + Math.sin(timeMs * 0.018 + bx) * 0.15;
      ctx.fillStyle = '#291512';
      ctx.fillRect(bp.sx - 11 * bp.scale, bp.sy - 34 * bp.scale, 22 * bp.scale, 34 * bp.scale);
      const fire = ctx.createRadialGradient(bp.sx, bp.sy - 38 * bp.scale, 2, bp.sx, bp.sy - 38 * bp.scale, 26 * bp.scale * flicker);
      fire.addColorStop(0, 'rgba(253, 224, 71, 0.9)');
      fire.addColorStop(0.5, 'rgba(249, 115, 22, 0.6)');
      fire.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = fire;
      ctx.beginPath();
      ctx.arc(bp.sx, bp.sy - 38 * bp.scale, 26 * bp.scale * flicker, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (theme === 'altar') {
    ctx.strokeStyle = 'rgba(168, 85, 247, 0.3)';
    ctx.lineWidth = 2.5;
    for (let i = -2; i <= 6; i++) {
      const px = (i * w) / 4 - cam.x * 0.26;
      const hover = Math.sin(timeMs * 0.002 + i) * 5;
      ctx.fillStyle = 'rgba(15, 10, 30, 0.82)';
      ctx.fillRect(px - 18, horizonY - 190 + hover, 36, 175);
      ctx.strokeRect(px - 11, horizonY - 165 + hover, 22, 120);
    }
  } else if (theme === 'summit') {
    const flashPulse = Math.sin(timeMs * 0.0027) * Math.sin(timeMs * 0.0071);
    if (flashPulse > 0.94) {
      ctx.strokeStyle = 'rgba(251, 113, 133, 0.72)';
      ctx.lineWidth = 2.5;
      const lx = w * 0.68 - cam.x * 0.2;
      ctx.beginPath();
      ctx.moveTo(lx, 0);
      ctx.lineTo(lx - 22, h * 0.18);
      ctx.lineTo(lx + 14, h * 0.3);
      ctx.lineTo(lx - 18, horizonY);
      ctx.stroke();
    }
  }

  // Horizon Depth Mist
  const mist = ctx.createLinearGradient(0, horizonY - 45, 0, horizonY + 12);
  mist.addColorStop(0, 'rgba(15, 23, 42, 0)');
  mist.addColorStop(1, 'rgba(15, 23, 42, 0.42)');
  ctx.fillStyle = mist;
  ctx.fillRect(0, horizonY - 45, w, 57);

  ctx.restore();
}

function drawPerspectiveFloor(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  theme: ArenaThemeId,
  timeMs: number,
  cam: ArenaCamera
) {
  const tl = project25D(ARENA_MIN_X - 240, 0, ARENA_MIN_Z, cam, w, h);
  const tr = project25D(ARENA_MAX_X + 240, 0, ARENA_MIN_Z, cam, w, h);
  const bl = project25D(ARENA_MIN_X - 240, 0, ARENA_MAX_Z + 120, cam, w, h);
  const br = project25D(ARENA_MAX_X + 240, 0, ARENA_MAX_Z + 120, cam, w, h);

  const floorGrad = ctx.createLinearGradient(0, tl.sy, 0, h);
  if (theme === 'bamboo') {
    floorGrad.addColorStop(0, '#142624');
    floorGrad.addColorStop(1, '#0b1414');
  } else if (theme === 'bridge') {
    floorGrad.addColorStop(0, '#1a2436');
    floorGrad.addColorStop(1, '#0d131f');
  } else if (theme === 'ramparts') {
    floorGrad.addColorStop(0, '#2b1614');
    floorGrad.addColorStop(1, '#120a0a');
  } else if (theme === 'altar') {
    floorGrad.addColorStop(0, '#1c1230');
    floorGrad.addColorStop(1, '#0c0817');
  } else {
    floorGrad.addColorStop(0, '#22151f');
    floorGrad.addColorStop(1, '#0c090e');
  }

  ctx.save();
  ctx.fillStyle = floorGrad;
  ctx.beginPath();
  ctx.moveTo(0, tl.sy);
  ctx.lineTo(w, tr.sy);
  ctx.lineTo(w, h);
  ctx.lineTo(0, h);
  ctx.closePath();
  ctx.fill();

  // Perspective Grid Lines for crisp 2.5D spatial depth feedback
  ctx.strokeStyle =
    theme === 'altar'
      ? 'rgba(168, 85, 247, 0.16)'
      : theme === 'ramparts'
      ? 'rgba(249, 115, 22, 0.14)'
      : theme === 'summit'
      ? 'rgba(244, 63, 94, 0.16)'
      : 'rgba(148, 163, 184, 0.13)';
  ctx.lineWidth = 1.2;

  // Horizontal Z-lane lines
  const zSteps = 5;
  for (let i = 0; i <= zSteps; i++) {
    const z = ARENA_MIN_Z + ((ARENA_MAX_Z - ARENA_MIN_Z) * i) / zSteps;
    const p1 = project25D(ARENA_MIN_X, 0, z, cam, w, h);
    const p2 = project25D(ARENA_MAX_X, 0, z, cam, w, h);
    ctx.beginPath();
    ctx.moveTo(p1.sx, p1.sy);
    ctx.lineTo(p2.sx, p2.sy);
    ctx.stroke();
  }

  // Converging X lines
  for (let x = ARENA_MIN_X; x <= ARENA_MAX_X; x += 136) {
    const back = project25D(x, 0, ARENA_MIN_Z, cam, w, h);
    const front = project25D(x, 0, ARENA_MAX_Z, cam, w, h);
    ctx.beginPath();
    ctx.moveTo(back.sx, back.sy);
    ctx.lineTo(front.sx, front.sy);
    ctx.stroke();
  }

  // Altar / Summit center rune circle in 2.5D perspective
  if (theme === 'altar' || theme === 'summit') {
    const c = project25D(0, 0, 10, cam, w, h);
    const rx = 180 * c.scale;
    const ry = 42 * c.scale;
    ctx.strokeStyle =
      theme === 'altar'
        ? 'rgba(192, 132, 252, 0.28)'
        : 'rgba(244, 63, 94, 0.25)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(c.sx, c.sy, rx, ry, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(
      c.sx,
      c.sy,
      rx * (0.68 + Math.sin(timeMs * 0.003) * 0.03),
      ry * (0.68 + Math.sin(timeMs * 0.003) * 0.03),
      0,
      0,
      Math.PI * 2
    );
    ctx.stroke();
  }

  // Arena Left & Right Boundary Markers
  for (const boundX of [ARENA_MIN_X, ARENA_MAX_X]) {
    const b1 = project25D(boundX, 0, ARENA_MIN_Z, cam, w, h);
    const b2 = project25D(boundX, 0, ARENA_MAX_Z, cam, w, h);
    ctx.strokeStyle = 'rgba(244, 63, 94, 0.45)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(b1.sx, b1.sy);
    ctx.lineTo(b2.sx, b2.sy);
    ctx.stroke();
  }

  // Suppress unused variable warnings for tl/tr/bl/br
  void tl;
  void tr;
  void bl;
  void br;
  ctx.restore();
}

function drawShadow(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  z: number,
  baseRadius: number,
  cam: ArenaCamera,
  w: number,
  h: number
) {
  const proj = project25D(x, 0, z, cam, w, h);
  const heightFactor = clamp(1 - y / 380, 0.35, 1);
  const rx = baseRadius * proj.scale * heightFactor;
  const ry = rx * 0.28;

  ctx.save();
  ctx.fillStyle = `rgba(0, 0, 0, ${0.46 * heightFactor})`;
  ctx.beginPath();
  ctx.ellipse(proj.sx, proj.floorY + 2, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawAfterimages(
  ctx: CanvasRenderingContext2D,
  ghosts: AfterimageGhost[],
  cam: ArenaCamera,
  w: number,
  h: number
) {
  for (const g of ghosts) {
    const p = project25D(g.x, g.y, g.z, cam, w, h);
    const totalScale = p.scale * g.scale;
    const skel = solveSkeletonPoints(
      p.sx,
      p.sy,
      g.facing,
      totalScale,
      g.pose,
      g.weapon
    );

    ctx.save();
    ctx.globalAlpha = g.alpha * 0.42;
    ctx.strokeStyle = g.color;
    ctx.lineCap = 'round';
    ctx.lineWidth = 9 * totalScale;
    const seg = (a: { x: number; y: number }, b: { x: number; y: number }, lw: number) => {
      ctx.lineWidth = lw * totalScale;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    };
    seg(skel.hipR, skel.kneeR, 10);
    seg(skel.kneeR, skel.footR, 8);
    seg(skel.hipL, skel.kneeL, 10);
    seg(skel.kneeL, skel.footL, 8);
    seg(skel.pelvis, skel.chest, 15);
    seg(skel.shoulderR, skel.elbowR, 9);
    seg(skel.elbowR, skel.handR, 7);
    ctx.fillStyle = g.color;
    ctx.beginPath();
    ctx.arc(skel.head.x, skel.head.y, 10 * totalScale, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawFighter(
  ctx: CanvasRenderingContext2D,
  f: FighterEntity,
  cam: ArenaCamera,
  w: number,
  h: number,
  timeMs: number
) {
  const def = getClassDef(f.archetypeId);
  const proj = project25D(f.x, f.y, f.z, cam, w, h);
  const totalScale = proj.scale * def.stats.scale;

  const weaponOverride: WeaponVisualType | undefined =
    f.state === 'attack' ? f.currentMove?.weaponOverride : undefined;

  const deathAlpha =
    f.state === 'dead' ? clamp(1 - f.stateElapsedMs / 1200, 0.15, 1) : 1;

  const hasSuperArmor =
    (f.state === 'attack' && Boolean(f.currentMove?.superArmor)) ||
    (f.isBoss && f.bossPhase === 2);

  const guardState: 'none' | 'guard' | 'parry' =
    f.state === 'parry' || (f.state === 'guard' && f.parryWindowMs > 0)
      ? 'parry'
      : f.state === 'guard'
      ? 'guard'
      : 'none';

  drawHighDetailFighterModel({
    ctx,
    archetypeId: f.archetypeId,
    footScreenX: proj.sx,
    footScreenY: proj.sy,
    facing: f.facing,
    scale: proj.scale,
    timeMs,
    pose: f.currentPose,
    scarfNodes: f.scarfNodes,
    weaponOverride,
    weaponTrail: f.weaponTrail,
    isPlayer: f.isPlayer,
    isBoss: f.isBoss,
    isElite: f.isElite,
    bossPhase: f.bossPhase,
    hitFlash: f.hitFlashMs > 0,
    superArmor: hasSuperArmor,
    guardState,
    recordTrail:
      f.state === 'attack' && Boolean(f.currentMove) && f.movePhase === 'active',
    alpha: deathAlpha,
  });

  // P1 / P2 / Enemy Mini Overhead Indicator
  if (f.state !== 'dead') {
    const skel = solveSkeletonPoints(
      proj.sx,
      proj.sy,
      f.facing,
      totalScale,
      f.currentPose,
      weaponOverride ?? def.weapon
    );
    const tagY = skel.head.y - 26 * totalScale;
    ctx.save();
    if (f.isPlayer) {
      ctx.fillStyle = f.controlSlot === 'p2' ? '#38bdf8' : '#fbbf24';
      ctx.beginPath();
      ctx.moveTo(skel.head.x, tagY + 7);
      ctx.lineTo(skel.head.x - 5, tagY);
      ctx.lineTo(skel.head.x + 5, tagY);
      ctx.closePath();
      ctx.fill();
    } else if (!f.isBoss) {
      const barW = (f.isElite ? 56 : 42) * totalScale;
      const barH = 4.5;
      const bx = skel.head.x - barW * 0.5;
      const by = tagY;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
      ctx.fillRect(bx - 1, by - 1, barW + 2, barH + 2);
      const hpRatio = clamp(f.hp / f.maxHp, 0, 1);
      ctx.fillStyle = f.isElite ? '#f97316' : '#e11d48';
      ctx.fillRect(bx, by, barW * hpRatio, barH);
    }
    ctx.restore();
  }
}

function drawProjectile(
  ctx: CanvasRenderingContext2D,
  p: ProjectileEntity,
  cam: ArenaCamera,
  w: number,
  h: number,
  timeMs: number
) {
  const proj = project25D(p.x, p.y, p.z, cam, w, h);
  const r = p.radius * proj.scale;
  const dir = p.vx >= 0 ? 1 : -1;

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.strokeStyle = p.color;
  ctx.fillStyle = p.color;
  ctx.shadowColor = p.color;
  ctx.shadowBlur = 14;

  if (p.type === 'crescent_wave' || p.type === 'boss_slash_wave') {
    ctx.lineWidth = 5 * proj.scale;
    ctx.beginPath();
    ctx.arc(
      proj.sx,
      proj.sy,
      r,
      dir === 1 ? -Math.PI * 0.42 : Math.PI * 0.58,
      dir === 1 ? Math.PI * 0.42 : Math.PI * 1.42
    );
    ctx.stroke();

    ctx.lineWidth = 2.5 * proj.scale;
    ctx.strokeStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(
      proj.sx - dir * 5 * proj.scale,
      proj.sy,
      r * 0.85,
      dir === 1 ? -Math.PI * 0.35 : Math.PI * 0.65,
      dir === 1 ? Math.PI * 0.35 : Math.PI * 1.35
    );
    ctx.stroke();
  } else {
    // Spinning shuriken / phantom blade
    ctx.translate(proj.sx, proj.sy);
    ctx.rotate(timeMs * 0.025 * dir);
    ctx.lineWidth = 2 * proj.scale;
    for (let i = 0; i < 4; i++) {
      ctx.rotate(Math.PI / 2);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(r * 0.9, -r * 0.22);
      ctx.lineTo(r * 0.35, 0);
      ctx.closePath();
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawParticles(
  ctx: CanvasRenderingContext2D,
  particles: ParticleEntity[],
  cam: ArenaCamera,
  w: number,
  h: number
) {
  ctx.save();
  for (const pt of particles) {
    const p = project25D(pt.x, pt.y, pt.z, cam, w, h);
    const alpha = clamp(pt.lifeMs / pt.maxLifeMs, 0, 1) * pt.alpha;
    if (alpha <= 0.01) continue;

    ctx.globalAlpha = alpha;
    if (pt.kind === 'ring') {
      const progress = 1 - pt.lifeMs / pt.maxLifeMs;
      const rad = pt.size * (0.4 + progress * 1.8) * p.scale;
      ctx.strokeStyle = pt.color;
      ctx.lineWidth = Math.max(1, (1 - progress) * 4.5 * p.scale);
      ctx.beginPath();
      ctx.ellipse(p.sx, p.sy, rad, rad * 0.36, 0, 0, Math.PI * 2);
      ctx.stroke();
    } else if (pt.kind === 'slash') {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.translate(p.sx, p.sy);
      ctx.rotate(pt.angle ?? 0);
      ctx.strokeStyle = pt.color;
      ctx.lineWidth = pt.size * p.scale;
      const halfL = (pt.length ?? 60) * 0.5 * p.scale;
      ctx.beginPath();
      ctx.moveTo(-halfL, 0);
      ctx.lineTo(halfL, 0);
      ctx.stroke();
      ctx.restore();
    } else if (pt.kind === 'spark') {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(p.sx, p.sy, pt.size * p.scale, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else {
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.ellipse(
        p.sx,
        p.sy,
        pt.size * p.scale,
        pt.size * 0.55 * p.scale,
        pt.angle ?? 0,
        0,
        Math.PI * 2
      );
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawFloatingTexts(
  ctx: CanvasRenderingContext2D,
  texts: FloatingTextEntity[],
  cam: ArenaCamera,
  w: number,
  h: number
) {
  ctx.save();
  ctx.textAlign = 'center';
  for (const ft of texts) {
    const p = project25D(ft.x, ft.y, ft.z, cam, w, h);
    const alpha = clamp(ft.lifeMs / Math.min(320, ft.maxLifeMs), 0, 1);
    ctx.globalAlpha = alpha;
    const size = Math.round(18 * ft.scale * clamp(p.scale, 0.85, 1.2));
    ctx.font = `700 ${size}px "Oswald", "Noto Sans SC", sans-serif`;
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(11, 14, 20, 0.9)';
    ctx.strokeText(ft.text, p.sx, p.sy);
    ctx.fillStyle = ft.color;
    ctx.fillText(ft.text, p.sx, p.sy);
  }
  ctx.restore();
}


