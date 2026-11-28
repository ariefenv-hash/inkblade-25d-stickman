import { getClassDef } from '../data/classes';
import {
  CharacterArchetypeId,
  FighterEntity,
  ScarfNode,
  WeaponTrailPoint,
  WeaponVisualType,
} from '../types';
import { SolvedSkeleton, clamp, solveSkeletonPoints } from './skeleton';

export interface DrawModelOptions {
  ctx: CanvasRenderingContext2D;
  archetypeId: CharacterArchetypeId;
  footScreenX: number;
  footScreenY: number;
  facing: 1 | -1;
  scale: number;
  timeMs: number;
  pose: FighterEntity['currentPose'];
  scarfNodes: ScarfNode[];
  weaponOverride?: WeaponVisualType;
  weaponTrail?: WeaponTrailPoint[];
  isPlayer?: boolean;
  isBoss?: boolean;
  isElite?: boolean;
  bossPhase?: 1 | 2;
  hitFlash?: boolean;
  superArmor?: boolean;
  guardState?: 'none' | 'guard' | 'parry';
  recordTrail?: boolean;
  alpha?: number;
}

export function drawHighDetailFighterModel(opts: DrawModelOptions) {
  const {
    ctx,
    archetypeId,
    footScreenX,
    footScreenY,
    facing,
    scale,
    timeMs,
    pose,
    scarfNodes,
    weaponOverride,
    weaponTrail,
    isPlayer = true,
    isBoss = false,
    bossPhase = 1,
    hitFlash = false,
    superArmor = false,
    guardState = 'none',
    recordTrail = false,
    alpha = 1,
  } = opts;

  const def = getClassDef(archetypeId);
  const totalScale = scale * def.stats.scale;
  const activeWeapon = weaponOverride ?? def.weapon;

  const skel = solveSkeletonPoints(
    footScreenX,
    footScreenY,
    facing,
    totalScale,
    pose,
    activeWeapon
  );

  // Record smooth blade/fist trail if requested
  if (recordTrail && weaponTrail) {
    weaponTrail.unshift({
      tipX: skel.weaponTip.x,
      tipY: skel.weaponTip.y,
      baseX: skel.weaponBase.x,
      baseY: skel.weaponBase.y,
      alpha: 0.94,
      color: def.colors.accent,
      width: 14 * totalScale,
    });
    if (weaponTrail.length > 11) {
      weaponTrail.length = 11;
    }
  }

  ctx.save();
  ctx.globalAlpha = alpha;

  // 1. Aura / Boss Phase 2 Orbiting Spirit Blades (Back Layer)
  if (isBoss && bossPhase === 2) {
    drawOrbitingSpiritSwords(ctx, skel.chest, totalScale, timeMs, def.colors.accent, -1);
  }

  if (superArmor || (isBoss && bossPhase === 2)) {
    const auraColor =
      isBoss && bossPhase === 2
        ? 'rgba(244, 63, 94, 0.28)'
        : 'rgba(245, 158, 11, 0.24)';
    const pulse = 1 + Math.sin(timeMs * 0.015) * 0.09;
    const grad = ctx.createRadialGradient(
      skel.chest.x,
      skel.chest.y + 8 * totalScale,
      4 * totalScale,
      skel.chest.x,
      skel.chest.y + 8 * totalScale,
      54 * totalScale * pulse
    );
    grad.addColorStop(0, auraColor);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(
      skel.chest.x,
      skel.chest.y + 8 * totalScale,
      42 * totalScale * pulse,
      58 * totalScale * pulse,
      0,
      0,
      Math.PI * 2
    );
    ctx.fill();
  }

  // Palette setup with 2.5D ink outline + back/front shading
  const inkOutline = '#070a0f';
  const primary = hitFlash ? '#ffffff' : def.colors.body;
  const shaded = hitFlash ? '#e2e8f0' : shadeHex(primary, -38);
  const backLimb = hitFlash ? '#cbd5e1' : shadeHex(primary, -58);
  const armorDark = hitFlash ? '#cbd5e1' : '#1b2230';
  const armorMid = hitFlash ? '#e2e8f0' : '#2a3447';
  const accent = def.colors.accent;
  const scarfCol = def.colors.scarf;

  // 2. Flowing Multi-Ribbon Scarf / War Cloak (Back Layer)
  drawFlowingScarf(ctx, scarfNodes, totalScale, scarfCol, accent, isBoss || archetypeId === 'phantom');

  // 3. Back Leg (Thigh + Armored Greave + Martial Boot)
  drawSculptedLimb(ctx, skel.hipR, skel.kneeR, 7.6 * totalScale, 5.4 * totalScale, backLimb, inkOutline, 1.5 * totalScale);
  drawSculptedLimb(ctx, skel.kneeR, skel.footR, 5.5 * totalScale, 3.6 * totalScale, backLimb, inkOutline, 1.4 * totalScale);
  drawMartialBoot(ctx, skel.kneeR, skel.footR, facing, totalScale, armorDark, accent);

  // 4. Back Arm + Offhand Weapon (e.g., Phantom offhand dagger)
  drawSculptedLimb(ctx, skel.shoulderL, skel.elbowL, 6.2 * totalScale, 4.6 * totalScale, backLimb, inkOutline, 1.4 * totalScale);
  drawSculptedLimb(ctx, skel.elbowL, skel.handL, 4.7 * totalScale, 3.5 * totalScale, backLimb, inkOutline, 1.3 * totalScale);
  drawBracer(ctx, skel.elbowL, skel.handL, totalScale, armorDark, accent, activeWeapon === 'gauntlets');

  if (activeWeapon === 'daggers_scythe' && skel.weaponBaseL && skel.weaponTipL) {
    drawDetailedWeapon(
      ctx,
      'daggers_scythe',
      skel.weaponBaseL,
      skel.weaponTipL,
      totalScale,
      accent,
      facing,
      false
    );
  }

  // 5. Sculpted Torso, Haori / Armor Vest & Waist Sash
  drawSculptedTorso(
    ctx,
    skel,
    facing,
    totalScale,
    primary,
    shaded,
    armorDark,
    armorMid,
    scarfCol,
    accent,
    inkOutline,
    archetypeId
  );

  // 6. Front Leg (Thigh + Knee Guard + Greave + Boot)
  drawSculptedLimb(ctx, skel.hipL, skel.kneeL, 8.0 * totalScale, 5.8 * totalScale, primary, inkOutline, 1.6 * totalScale, def.colors.rim);
  drawSculptedLimb(ctx, skel.kneeL, skel.footL, 5.8 * totalScale, 3.8 * totalScale, primary, inkOutline, 1.5 * totalScale, def.colors.rim);
  drawJointCap(ctx, skel.kneeL, 4.4 * totalScale, armorMid, accent);
  drawMartialBoot(ctx, skel.kneeL, skel.footL, facing, totalScale, armorMid, accent);

  // 7. Shoulder Pauldron (Back/Torso Junction)
  drawPauldron(ctx, skel.shoulderR, facing, totalScale, armorMid, accent, archetypeId);

  // 8. Head, Facial Shadow, Glowing Martial Eyes & Detailed Headgear
  drawDetailedHead(
    ctx,
    skel.head,
    facing,
    totalScale,
    primary,
    shaded,
    inkOutline,
    def.headgear,
    scarfCol,
    accent,
    isPlayer,
    timeMs
  );

  // 9. Front Arm & Main Weapon
  drawSculptedLimb(ctx, skel.shoulderR, skel.elbowR, 6.4 * totalScale, 4.8 * totalScale, primary, inkOutline, 1.5 * totalScale, def.colors.rim);
  drawSculptedLimb(ctx, skel.elbowR, skel.handR, 4.9 * totalScale, 3.6 * totalScale, primary, inkOutline, 1.4 * totalScale, def.colors.rim);
  drawBracer(ctx, skel.elbowR, skel.handR, totalScale, armorMid, accent, activeWeapon === 'gauntlets');

  // If Phantom switches to Scythe during heavy/ult (weaponOverride === 'spear'), draw Spectral Scythe!
  const isSpectralScythe =
    archetypeId === 'phantom' && weaponOverride === 'spear';

  drawDetailedWeapon(
    ctx,
    activeWeapon,
    skel.weaponBase,
    skel.weaponTip,
    totalScale,
    accent,
    facing,
    isSpectralScythe
  );

  // 10. Boss Phase 2 Front Orbiting Spirit Blade + Weapon Trail
  if (isBoss && bossPhase === 2) {
    drawOrbitingSpiritSwords(ctx, skel.chest, totalScale, timeMs, accent, 1);
  }

  if (weaponTrail && weaponTrail.length >= 2) {
    drawWeaponMotionArc(ctx, weaponTrail);
  }

  // 11. Guard / Parry Energy Barrier
  if (guardState !== 'none') {
    drawGuardBarrier(ctx, skel.chest, facing, totalScale, guardState, accent);
  }

  ctx.restore();
}

function drawSculptedLimb(
  ctx: CanvasRenderingContext2D,
  p1: { x: number; y: number },
  p2: { x: number; y: number },
  r1: number,
  r2: number,
  fillColor: string,
  outlineColor: string,
  outlineWidth: number,
  rimColor?: string
) {
  const dx = p2.x - p1.x;
  const dy = p2.y - p1.y;
  const len = Math.hypot(dx, dy);
  if (len < 0.5) return;

  const nx = -dy / len;
  const ny = dx / len;
  const midX = (p1.x + p2.x) * 0.5 + nx * (r1 * 0.14);
  const midY = (p1.y + p2.y) * 0.5 + ny * (r1 * 0.14);

  const grad = ctx.createLinearGradient(
    p1.x - nx * r1,
    p1.y - ny * r1,
    p1.x + nx * r1,
    p1.y + ny * r1
  );
  grad.addColorStop(0, shadeHex(fillColor, -26));
  grad.addColorStop(0.55, fillColor);
  grad.addColorStop(1, shadeHex(fillColor, 14));

  ctx.save();
  ctx.fillStyle = grad;
  ctx.strokeStyle = outlineColor;
  ctx.lineWidth = outlineWidth;
  ctx.lineJoin = 'round';

  ctx.beginPath();
  ctx.moveTo(p1.x + nx * r1, p1.y + ny * r1);
  ctx.quadraticCurveTo(
    midX + nx * ((r1 + r2) * 0.52),
    midY + ny * ((r1 + r2) * 0.52),
    p2.x + nx * r2,
    p2.y + ny * r2
  );
  ctx.arc(p2.x, p2.y, r2, Math.atan2(ny, nx), Math.atan2(-ny, -nx));
  ctx.quadraticCurveTo(
    midX - nx * ((r1 + r2) * 0.45),
    midY - ny * ((r1 + r2) * 0.45),
    p1.x - nx * r1,
    p1.y - ny * r1
  );
  ctx.arc(p1.x, p1.y, r1, Math.atan2(-ny, -nx), Math.atan2(ny, nx));
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  if (rimColor) {
    ctx.strokeStyle = rimColor;
    ctx.lineWidth = Math.max(0.8, outlineWidth * 0.65);
    ctx.globalAlpha *= 0.65;
    ctx.beginPath();
    ctx.moveTo(p1.x + nx * (r1 * 0.72), p1.y + ny * (r1 * 0.72));
    ctx.lineTo(p2.x + nx * (r2 * 0.72), p2.y + ny * (r2 * 0.72));
    ctx.stroke();
  }
  ctx.restore();
}

function drawSculptedTorso(
  ctx: CanvasRenderingContext2D,
  skel: SolvedSkeleton,
  facing: 1 | -1,
  scale: number,
  primary: string,
  shaded: string,
  armorDark: string,
  armorMid: string,
  scarfCol: string,
  accent: string,
  outline: string,
  archetypeId: CharacterArchetypeId
) {
  const dx = skel.chest.x - skel.pelvis.x;
  const dy = skel.chest.y - skel.pelvis.y;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;

  const hipHalf = 8.2 * scale;
  const chestHalf = (archetypeId === 'brawler' || archetypeId === 'flame_warden' ? 13.5 : 11.4) * scale;

  const grad = ctx.createLinearGradient(
    skel.chest.x - facing * 12 * scale,
    skel.chest.y,
    skel.chest.x + facing * 14 * scale,
    skel.pelvis.y
  );
  grad.addColorStop(0, shaded);
  grad.addColorStop(0.5, primary);
  grad.addColorStop(1, primary);

  ctx.save();
  ctx.fillStyle = grad;
  ctx.strokeStyle = outline;
  ctx.lineWidth = 1.6 * scale;

  // Athletic V-taper torso polygon
  ctx.beginPath();
  ctx.moveTo(skel.pelvis.x - nx * hipHalf, skel.pelvis.y - ny * hipHalf);
  ctx.lineTo(skel.chest.x - nx * chestHalf, skel.chest.y - ny * chestHalf);
  ctx.quadraticCurveTo(
    skel.chest.x,
    skel.chest.y - 6 * scale,
    skel.chest.x + nx * chestHalf,
    skel.chest.y + ny * chestHalf
  );
  ctx.lineTo(skel.pelvis.x + nx * hipHalf, skel.pelvis.y + ny * hipHalf);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Chest Armor / Martial Robe Cross-Lapel
  ctx.fillStyle = armorDark;
  ctx.beginPath();
  ctx.moveTo(skel.chest.x - nx * (chestHalf * 0.72), skel.chest.y - ny * (chestHalf * 0.72));
  ctx.lineTo(skel.chest.x + nx * (chestHalf * 0.72), skel.chest.y + ny * (chestHalf * 0.72));
  ctx.lineTo(skel.pelvis.x + nx * (hipHalf * 0.9), skel.pelvis.y + ny * (hipHalf * 0.9));
  ctx.lineTo(skel.pelvis.x - nx * (hipHalf * 0.9), skel.pelvis.y - ny * (hipHalf * 0.9));
  ctx.closePath();
  ctx.fill();

  // Chest Plate / Emblem Detail
  ctx.strokeStyle = accent;
  ctx.lineWidth = 1.5 * scale;
  ctx.beginPath();
  ctx.moveTo(skel.chest.x - facing * 4 * scale, skel.chest.y + 3 * scale);
  ctx.lineTo(skel.pelvis.x + facing * 4 * scale, skel.pelvis.y - 4 * scale);
  ctx.stroke();

  // Martial Waist Sash / Belt & Tassets
  ctx.fillStyle = scarfCol;
  ctx.strokeStyle = outline;
  ctx.lineWidth = 1.2 * scale;
  ctx.beginPath();
  ctx.ellipse(skel.pelvis.x, skel.pelvis.y, 9.5 * scale, 4.2 * scale, Math.atan2(dy, dx) + Math.PI / 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Lower robe skirt / tasset flaps for Ronin, Lancer, Phantom, Boss
  if (
    archetypeId === 'ronin' ||
    archetypeId === 'lancer' ||
    archetypeId === 'phantom' ||
    archetypeId === 'sword_demon_boss' ||
    archetypeId === 'flame_warden'
  ) {
    ctx.fillStyle = armorMid;
    ctx.beginPath();
    ctx.moveTo(skel.pelvis.x - 8 * scale, skel.pelvis.y + 1 * scale);
    ctx.lineTo(skel.pelvis.x - facing * 13 * scale, skel.pelvis.y + 16 * scale);
    ctx.lineTo(skel.pelvis.x + facing * 7 * scale, skel.pelvis.y + 13 * scale);
    ctx.lineTo(skel.pelvis.x + 8 * scale, skel.pelvis.y + 1 * scale);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = accent;
    ctx.lineWidth = 1.1 * scale;
    ctx.stroke();
  }

  ctx.restore();
}

function drawPauldron(
  ctx: CanvasRenderingContext2D,
  shoulder: { x: number; y: number },
  facing: 1 | -1,
  scale: number,
  armorMid: string,
  accent: string,
  archetypeId: CharacterArchetypeId
) {
  if (archetypeId === 'ink_disciple') return;
  ctx.save();
  ctx.translate(shoulder.x, shoulder.y);
  ctx.fillStyle = armorMid;
  ctx.strokeStyle = accent;
  ctx.lineWidth = 1.4 * scale;

  ctx.beginPath();
  ctx.moveTo(-7 * facing * scale, -4 * scale);
  ctx.quadraticCurveTo(0, -10 * scale, 9 * facing * scale, -2 * scale);
  ctx.lineTo(6 * facing * scale, 6 * scale);
  ctx.lineTo(-8 * facing * scale, 4 * scale);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawBracer(
  ctx: CanvasRenderingContext2D,
  elbow: { x: number; y: number },
  hand: { x: number; y: number },
  scale: number,
  armorColor: string,
  accent: string,
  isGauntlet: boolean
) {
  const dx = hand.x - elbow.x;
  const dy = hand.y - elbow.y;
  const len = Math.hypot(dx, dy) || 1;
  const start = { x: elbow.x + dx * 0.35, y: elbow.y + dy * 0.35 };
  const nx = -dy / len;
  const ny = dx / len;
  const w = (isGauntlet ? 6.8 : 4.8) * scale;

  ctx.save();
  ctx.fillStyle = armorColor;
  ctx.strokeStyle = accent;
  ctx.lineWidth = (isGauntlet ? 1.8 : 1.1) * scale;
  ctx.beginPath();
  ctx.moveTo(start.x + nx * w, start.y + ny * w);
  ctx.lineTo(hand.x + nx * (w * 0.92), hand.y + ny * (w * 0.92));
  ctx.lineTo(hand.x - nx * (w * 0.92), hand.y - ny * (w * 0.92));
  ctx.lineTo(start.x - nx * w, start.y - ny * w);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  if (isGauntlet) {
    ctx.fillStyle = accent;
    ctx.shadowColor = accent;
    ctx.shadowBlur = 12 * scale;
    ctx.beginPath();
    ctx.arc(hand.x, hand.y, 6.2 * scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
  }
  ctx.restore();
}

function drawJointCap(
  ctx: CanvasRenderingContext2D,
  pos: { x: number; y: number },
  r: number,
  fill: string,
  accent: string
) {
  ctx.save();
  ctx.fillStyle = fill;
  ctx.strokeStyle = accent;
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.arc(pos.x, pos.y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawMartialBoot(
  ctx: CanvasRenderingContext2D,
  knee: { x: number; y: number },
  foot: { x: number; y: number },
  facing: 1 | -1,
  scale: number,
  color: string,
  accent: string
) {
  ctx.save();
  ctx.fillStyle = color;
  ctx.strokeStyle = '#070a0f';
  ctx.lineWidth = 1.3 * scale;
  const angle = Math.atan2(foot.y - knee.y, foot.x - knee.x) - Math.PI / 2;
  ctx.translate(foot.x, foot.y);
  ctx.rotate(clamp(angle * 0.25, -0.4, 0.4));

  ctx.beginPath();
  ctx.moveTo(-4 * facing * scale, -4 * scale);
  ctx.lineTo(4 * facing * scale, -4 * scale);
  ctx.lineTo(10 * facing * scale, 2.5 * scale);
  ctx.lineTo(-4 * facing * scale, 3 * scale);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = accent;
  ctx.lineWidth = 1.1 * scale;
  ctx.beginPath();
  ctx.moveTo(-3 * facing * scale, -3 * scale);
  ctx.lineTo(4 * facing * scale, -3 * scale);
  ctx.stroke();
  ctx.restore();
}

function drawDetailedHead(
  ctx: CanvasRenderingContext2D,
  head: { x: number; y: number },
  facing: 1 | -1,
  scale: number,
  primary: string,
  shaded: string,
  outline: string,
  headgear: string,
  scarfColor: string,
  accentColor: string,
  isPlayer: boolean,
  timeMs: number
) {
  const r = 10.2 * scale;
  ctx.save();

  // 3D Spherical Head Shading
  const hGrad = ctx.createRadialGradient(
    head.x + facing * 3 * scale,
    head.y - 3 * scale,
    2 * scale,
    head.x,
    head.y,
    r
  );
  hGrad.addColorStop(0, primary);
  hGrad.addColorStop(0.7, primary);
  hGrad.addColorStop(1, shaded);

  ctx.fillStyle = hGrad;
  ctx.strokeStyle = outline;
  ctx.lineWidth = 1.6 * scale;
  ctx.beginPath();
  ctx.arc(head.x, head.y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Expressive Glowing Martial Eye Slit + Brow
  const eyeColor = isPlayer ? accentColor : '#f43f5e';
  const eyeX = head.x + facing * 4.6 * scale;
  const eyeY = head.y - 1.0 * scale;

  ctx.fillStyle = eyeColor;
  ctx.shadowColor = eyeColor;
  ctx.shadowBlur = 8 * scale;
  ctx.beginPath();
  ctx.moveTo(eyeX - facing * 3.5 * scale, eyeY - 1.6 * scale);
  ctx.lineTo(eyeX + facing * 3.6 * scale, eyeY - 0.3 * scale);
  ctx.lineTo(eyeX + facing * 1.4 * scale, eyeY + 1.8 * scale);
  ctx.lineTo(eyeX - facing * 2.8 * scale, eyeY + 0.8 * scale);
  ctx.closePath();
  ctx.fill();
  ctx.shadowBlur = 0;

  // Detailed Headgear
  if (headgear === 'ronin_hat') {
    // Layered bamboo conical hat (斗笠) with rim shadow & chin cord
    const hatGrad = ctx.createLinearGradient(
      head.x - 22 * scale,
      head.y - 18 * scale,
      head.x + 22 * scale,
      head.y - 2 * scale
    );
    hatGrad.addColorStop(0, '#334155');
    hatGrad.addColorStop(0.5, '#1e293b');
    hatGrad.addColorStop(1, '#0f172a');

    ctx.fillStyle = hatGrad;
    ctx.strokeStyle = accentColor;
    ctx.lineWidth = 1.5 * scale;
    ctx.beginPath();
    ctx.moveTo(head.x - 23 * scale, head.y - 3 * scale);
    ctx.quadraticCurveTo(head.x, head.y - 19 * scale, head.x + 23 * scale, head.y - 3 * scale);
    ctx.quadraticCurveTo(head.x, head.y - 6.5 * scale, head.x - 23 * scale, head.y - 3 * scale);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Hat weave ring
    ctx.strokeStyle = 'rgba(248, 250, 252, 0.25)';
    ctx.lineWidth = 1.0 * scale;
    ctx.beginPath();
    ctx.moveTo(head.x - 13 * scale, head.y - 8 * scale);
    ctx.lineTo(head.x + 13 * scale, head.y - 8 * scale);
    ctx.stroke();
  } else if (headgear === 'headband') {
    ctx.fillStyle = scarfColor;
    ctx.strokeStyle = outline;
    ctx.lineWidth = 1.1 * scale;
    ctx.fillRect(head.x - r * 0.98, head.y - 5.5 * scale, r * 1.96, 3.8 * scale);
    // Fluttering headband tail
    const flutter = Math.sin(timeMs * 0.012) * 3 * scale;
    ctx.strokeStyle = scarfColor;
    ctx.lineWidth = 2.8 * scale;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(head.x - facing * r * 0.9, head.y - 3.6 * scale);
    ctx.quadraticCurveTo(
      head.x - facing * (r + 9 * scale),
      head.y - 5 * scale + flutter,
      head.x - facing * (r + 16 * scale),
      head.y + 1 * scale - flutter
    );
    ctx.stroke();
  } else if (headgear === 'plume') {
    // General's helm brow + flowing dual plume crest
    ctx.fillStyle = '#1e293b';
    ctx.strokeStyle = accentColor;
    ctx.lineWidth = 1.4 * scale;
    ctx.beginPath();
    ctx.arc(head.x, head.y - 2 * scale, r * 1.06, Math.PI * 1.02, Math.PI * 1.98);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    const wave = Math.sin(timeMs * 0.01) * 4 * scale;
    ctx.strokeStyle = scarfColor;
    ctx.lineWidth = 3.6 * scale;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(head.x, head.y - r * 1.08);
    ctx.bezierCurveTo(
      head.x - facing * 12 * scale,
      head.y - r - 18 * scale + wave,
      head.x - facing * 22 * scale,
      head.y - r - 10 * scale - wave,
      head.x - facing * 28 * scale,
      head.y - r + 2 * scale + wave
    );
    ctx.stroke();
  } else if (headgear === 'hood') {
    // Deep assassin cowl hood with pointed rear peak
    ctx.fillStyle = '#17142b';
    ctx.strokeStyle = accentColor;
    ctx.lineWidth = 1.3 * scale;
    ctx.beginPath();
    ctx.arc(head.x, head.y, r * 1.15, Math.PI * 0.68, Math.PI * 2.05);
    ctx.lineTo(head.x - facing * 15 * scale, head.y - 6 * scale);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (headgear === 'demon_horns') {
    // Curved segmented demon horns + crown plate
    ctx.fillStyle = '#1f121b';
    ctx.strokeStyle = accentColor;
    ctx.lineWidth = 1.4 * scale;
    ctx.beginPath();
    ctx.arc(head.x, head.y - 2 * scale, r * 1.05, Math.PI * 1.05, Math.PI * 1.95);
    ctx.fill();

    for (const dir of [-1, 1]) {
      ctx.fillStyle = '#f43f5e';
      ctx.strokeStyle = '#070a0f';
      ctx.lineWidth = 1.2 * scale;
      ctx.beginPath();
      ctx.moveTo(head.x + dir * 4 * scale, head.y - r * 0.72);
      ctx.quadraticCurveTo(
        head.x + dir * 13 * scale,
        head.y - r - 6 * scale,
        head.x + dir * 16 * scale,
        head.y - r - 16 * scale
      );
      ctx.quadraticCurveTo(
        head.x + dir * 10 * scale,
        head.y - r - 3 * scale,
        head.x + dir * 8.5 * scale,
        head.y - r * 0.42
      );
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  }

  ctx.restore();
}

function drawFlowingScarf(
  ctx: CanvasRenderingContext2D,
  nodes: ScarfNode[],
  scale: number,
  scarfColor: string,
  accentColor: string,
  hasCloakTrim: boolean
) {
  if (nodes.length < 2) return;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  for (let i = 0; i < nodes.length - 1; i++) {
    const a = nodes[i];
    const b = nodes[i + 1];
    const w = Math.max(2, (8.6 - i * 1.4) * scale);

    ctx.strokeStyle = '#070a0f';
    ctx.lineWidth = w + 2.2 * scale;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();

    ctx.strokeStyle = scarfColor;
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();

    if (hasCloakTrim && i === nodes.length - 2) {
      ctx.strokeStyle = accentColor;
      ctx.lineWidth = 1.4 * scale;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawDetailedWeapon(
  ctx: CanvasRenderingContext2D,
  weapon: WeaponVisualType,
  base: { x: number; y: number },
  tip: { x: number; y: number },
  scale: number,
  accent: string,
  facing: 1 | -1,
  isSpectralScythe: boolean
) {
  if (weapon === 'none' || weapon === 'gauntlets') return;

  ctx.save();
  const dx = tip.x - base.x;
  const dy = tip.y - base.y;
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len;
  const uy = dy / len;
  const nx = -uy;
  const ny = ux;

  if (isSpectralScythe) {
    // Giant Phantom Crescent Scythe!
    ctx.strokeStyle = '#1e1b4b';
    ctx.lineWidth = 3.8 * scale;
    ctx.beginPath();
    ctx.moveTo(base.x, base.y);
    ctx.lineTo(tip.x, tip.y);
    ctx.stroke();

    ctx.fillStyle = '#e879f9';
    ctx.strokeStyle = '#ffffff';
    ctx.shadowColor = accent;
    ctx.shadowBlur = 16 * scale;
    ctx.lineWidth = 1.6 * scale;
    ctx.beginPath();
    ctx.moveTo(tip.x, tip.y);
    ctx.quadraticCurveTo(
      tip.x - nx * 24 * facing * scale - ux * 8 * scale,
      tip.y - ny * 24 * facing * scale - uy * 8 * scale,
      tip.x - nx * 36 * facing * scale - ux * 26 * scale,
      tip.y - ny * 36 * facing * scale - uy * 26 * scale
    );
    ctx.quadraticCurveTo(
      tip.x - nx * 16 * facing * scale - ux * 16 * scale,
      tip.y - ny * 16 * facing * scale - uy * 16 * scale,
      tip.x - ux * 10 * scale,
      tip.y - uy * 10 * scale
    );
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    return;
  }

  if (weapon === 'katana' || weapon === 'greatsword') {
    const isGreat = weapon === 'greatsword';
    const bladeW = (isGreat ? 5.2 : 2.9) * scale;
    const hiltLen = (isGreat ? 16 : 12) * scale;
    const hiltEnd = { x: base.x + ux * hiltLen, y: base.y + uy * hiltLen };

    // Wrapped Hilt + Pommel
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = (isGreat ? 4.2 : 3.2) * scale;
    ctx.beginPath();
    ctx.moveTo(base.x, base.y);
    ctx.lineTo(hiltEnd.x, hiltEnd.y);
    ctx.stroke();

    // Tsuba Guard
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = (isGreat ? 3.5 : 2.6) * scale;
    ctx.beginPath();
    ctx.moveTo(hiltEnd.x - nx * (isGreat ? 8 : 5.8) * scale, hiltEnd.y - ny * (isGreat ? 8 : 5.8) * scale);
    ctx.lineTo(hiltEnd.x + nx * (isGreat ? 8 : 5.8) * scale, hiltEnd.y + ny * (isGreat ? 8 : 5.8) * scale);
    ctx.stroke();

    // Slightly curved blade edge with metallic gradient & rim glow
    const bladeGrad = ctx.createLinearGradient(hiltEnd.x, hiltEnd.y, tip.x, tip.y);
    bladeGrad.addColorStop(0, '#cbd5e1');
    bladeGrad.addColorStop(0.6, '#f8fafc');
    bladeGrad.addColorStop(1, '#ffffff');

    const curveMidX = (hiltEnd.x + tip.x) * 0.5 + nx * 2.2 * facing * scale;
    const curveMidY = (hiltEnd.y + tip.y) * 0.5 + ny * 2.2 * facing * scale;

    ctx.fillStyle = bladeGrad;
    ctx.strokeStyle = accent;
    ctx.shadowColor = accent;
    ctx.shadowBlur = (isGreat ? 12 : 8) * scale;
    ctx.lineWidth = 1.4 * scale;
    ctx.beginPath();
    ctx.moveTo(hiltEnd.x - nx * bladeW * 0.5, hiltEnd.y - ny * bladeW * 0.5);
    ctx.quadraticCurveTo(curveMidX - nx * bladeW * 0.35, curveMidY - ny * bladeW * 0.35, tip.x, tip.y);
    ctx.quadraticCurveTo(curveMidX + nx * bladeW * 0.55, curveMidY + ny * bladeW * 0.55, hiltEnd.x + nx * bladeW * 0.5, hiltEnd.y + ny * bladeW * 0.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (weapon === 'spear') {
    const neck = { x: tip.x - ux * 18 * scale, y: tip.y - uy * 18 * scale };

    // Dark lacquered spear shaft
    ctx.strokeStyle = '#451a03';
    ctx.lineWidth = 3.2 * scale;
    ctx.beginPath();
    ctx.moveTo(base.x, base.y);
    ctx.lineTo(neck.x, neck.y);
    ctx.stroke();

    // Gold ferrule collar
    ctx.fillStyle = '#fbbf24';
    ctx.beginPath();
    ctx.arc(neck.x, neck.y, 3.4 * scale, 0, Math.PI * 2);
    ctx.fill();

    // Flowing silk tassel
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2.4 * scale;
    ctx.beginPath();
    ctx.moveTo(neck.x, neck.y);
    ctx.quadraticCurveTo(
      neck.x - facing * 5 * scale,
      neck.y + 7 * scale,
      neck.x - facing * 10 * scale,
      neck.y + 12 * scale
    );
    ctx.stroke();

    // Multi-faceted Spearhead
    ctx.fillStyle = '#f8fafc';
    ctx.strokeStyle = accent;
    ctx.shadowColor = accent;
    ctx.shadowBlur = 10 * scale;
    ctx.lineWidth = 1.4 * scale;
    ctx.beginPath();
    ctx.moveTo(neck.x - nx * 4.5 * scale, neck.y - ny * 4.5 * scale);
    ctx.lineTo(tip.x + ux * 8 * scale, tip.y + uy * 8 * scale);
    ctx.lineTo(neck.x + nx * 4.5 * scale, neck.y + ny * 4.5 * scale);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (weapon === 'daggers_scythe') {
    ctx.fillStyle = '#e2e8f0';
    ctx.strokeStyle = accent;
    ctx.shadowColor = accent;
    ctx.shadowBlur = 9 * scale;
    ctx.lineWidth = 1.4 * scale;
    ctx.beginPath();
    ctx.moveTo(base.x - nx * 3.0 * scale, base.y - ny * 3.0 * scale);
    ctx.quadraticCurveTo(
      (base.x + tip.x) * 0.5 + nx * 3 * facing * scale,
      (base.y + tip.y) * 0.5 + ny * 3 * facing * scale,
      tip.x,
      tip.y
    );
    ctx.lineTo(base.x + nx * 3.0 * scale, base.y + ny * 3.0 * scale);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  ctx.restore();
}

function drawOrbitingSpiritSwords(
  ctx: CanvasRenderingContext2D,
  chest: { x: number; y: number },
  scale: number,
  timeMs: number,
  color: string,
  layerSign: -1 | 1
) {
  ctx.save();
  for (let i = 0; i < 4; i++) {
    const angle = timeMs * 0.003 + (i * Math.PI) / 2;
    const sinA = Math.sin(angle);
    if ((layerSign === -1 && sinA >= 0) || (layerSign === 1 && sinA < 0)) {
      continue;
    }
    const sx = chest.x + Math.cos(angle) * 34 * scale;
    const sy = chest.y - 6 * scale + sinA * 10 * scale;
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = color;
    ctx.shadowColor = color;
    ctx.shadowBlur = 10 * scale;
    ctx.lineWidth = 1.5 * scale;
    ctx.beginPath();
    ctx.moveTo(sx, sy - 16 * scale);
    ctx.lineTo(sx + 2.8 * scale, sy);
    ctx.lineTo(sx, sy + 7 * scale);
    ctx.lineTo(sx - 2.8 * scale, sy);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

function drawWeaponMotionArc(
  ctx: CanvasRenderingContext2D,
  trail: WeaponTrailPoint[]
) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < trail.length - 1; i++) {
    const a = trail[i];
    const b = trail[i + 1];
    const alpha = a.alpha * (1 - i / trail.length) * 0.78;
    if (alpha <= 0.02) continue;

    ctx.fillStyle = a.color;
    ctx.globalAlpha = alpha;
    ctx.beginPath();
    ctx.moveTo(a.baseX, a.baseY);
    ctx.lineTo(a.tipX, a.tipY);
    ctx.lineTo(b.tipX, b.tipY);
    ctx.lineTo(b.baseX, b.baseY);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function drawGuardBarrier(
  ctx: CanvasRenderingContext2D,
  chest: { x: number; y: number },
  facing: 1 | -1,
  scale: number,
  state: 'guard' | 'parry',
  accent: string
) {
  ctx.save();
  const shieldX = chest.x + facing * 21 * scale;
  const shieldY = chest.y + 8 * scale;
  const col = state === 'parry' ? '#fbbf24' : accent;
  ctx.strokeStyle = col;
  ctx.shadowColor = col;
  ctx.shadowBlur = state === 'parry' ? 16 * scale : 8 * scale;
  ctx.lineWidth = (state === 'parry' ? 4.5 : 2.6) * scale;
  ctx.beginPath();
  ctx.arc(
    shieldX,
    shieldY,
    30 * scale,
    facing === 1 ? -Math.PI * 0.45 : Math.PI * 0.55,
    facing === 1 ? Math.PI * 0.45 : Math.PI * 1.45
  );
  ctx.stroke();
  ctx.restore();
}

function shadeHex(hex: string, amount: number): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return hex;
  const num = parseInt(clean, 16);
  const r = clamp((num >> 16) + amount, 0, 255);
  const g = clamp(((num >> 8) & 0x00ff) + amount, 0, 255);
  const b = clamp((num & 0x0000ff) + amount, 0, 255);
  return `#${((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1)}`;
}
