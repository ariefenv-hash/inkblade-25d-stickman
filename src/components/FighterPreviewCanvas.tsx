import { useEffect, useRef } from 'react';
import { getClassDef } from '../game/data/classes';
import { BASE_IDLE_POSE } from '../game/data/poses';
import { drawHighDetailFighterModel } from '../game/engine/characterModel';
import {
  computeTargetPose,
  createScarfNodes,
  lerpPose,
  solveSkeletonPoints,
  updateScarfPhysics,
} from '../game/engine/skeleton';
import { CharacterArchetypeId, FighterEntity } from '../game/types';

interface FighterPreviewCanvasProps {
  archetypeId: CharacterArchetypeId;
  facing?: 1 | -1;
  width?: number;
  height?: number;
  showcaseAttack?: boolean;
}

export function FighterPreviewCanvas({
  archetypeId,
  facing = 1,
  width = 240,
  height = 240,
  showcaseAttack = true,
}: FighterPreviewCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = width * dpr;
    canvas.height = height * dpr;

    const def = getClassDef(archetypeId);
    const mockFighter: FighterEntity = {
      uid: 'preview',
      team: 'p1',
      isPlayer: true,
      isBoss: archetypeId === 'sword_demon_boss',
      isElite: false,
      archetypeId,
      displayName: def.name,
      x: 0,
      y: 0,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      facing,
      hp: def.stats.maxHp,
      maxHp: def.stats.maxHp,
      stamina: 100,
      maxStamina: 100,
      energy: 0,
      maxEnergy: 100,
      guardGauge: 60,
      maxGuardGauge: 60,
      state: 'idle',
      stateElapsedMs: 0,
      stateDurationMs: 0,
      invulnMs: 0,
      parryWindowMs: 0,
      hitFlashMs: 0,
      bossPhase: 1,
      currentMove: null,
      movePhase: 'windup',
      hitsDeliveredInMove: 0,
      hitTargetIdsInPulse: new Set(),
      comboCount: 0,
      comboResetTimerMs: 0,
      maxComboAchieved: 0,
      totalDamageDealt: 0,
      skill1CooldownMs: 0,
      skill2CooldownMs: 0,
      bufferedAction: null,
      animTimeMs: 0,
      currentPose: { ...BASE_IDLE_POSE },
      scarfNodes: createScarfNodes(width * 0.5, height * 0.45, 5),
      weaponTrail: [],
      afterimages: [],
      aiThinkTimerMs: 0,
      aiDesiredRangeX: 80,
      aiActionCooldownMs: 0,
      aiStrafeDir: 1,
    };

    let rafId = 0;
    let lastTime = performance.now();
    let attackCycleTimer = 1100;
    let comboToggle = 0;

    const tick = (now: number) => {
      const dtMs = Math.min(34, Math.max(1, now - lastTime));
      lastTime = now;
      const dtSec = dtMs / 1000;

      mockFighter.animTimeMs += dtMs;
      mockFighter.stateElapsedMs += dtMs;

      if (showcaseAttack) {
        attackCycleTimer -= dtMs;
        if (attackCycleTimer <= 0 && mockFighter.state === 'idle') {
          const choices = [def.moves.L1, def.moves.LH, def.moves.H1].filter(Boolean);
          const move = choices[comboToggle % choices.length];
          comboToggle += 1;
          if (move) {
            mockFighter.state = 'attack';
            mockFighter.currentMove = move;
            mockFighter.stateElapsedMs = 0;
            mockFighter.movePhase = 'windup';
          }
          attackCycleTimer = 2400;
        }
      }

      if (mockFighter.state === 'attack' && mockFighter.currentMove) {
        const m = mockFighter.currentMove;
        const total = m.windupMs + m.activeMs + m.recoveryMs;
        if (mockFighter.stateElapsedMs < m.windupMs) {
          mockFighter.movePhase = 'windup';
        } else if (mockFighter.stateElapsedMs < m.windupMs + m.activeMs) {
          mockFighter.movePhase = 'active';
        } else {
          mockFighter.movePhase = 'recovery';
        }
        if (mockFighter.stateElapsedMs >= total) {
          mockFighter.state = 'idle';
          mockFighter.currentMove = null;
          mockFighter.stateElapsedMs = 0;
        }
      }

      const targetPose = computeTargetPose(mockFighter);
      mockFighter.currentPose = lerpPose(
        mockFighter.currentPose,
        targetPose,
        Math.min(1, dtSec * 16)
      );

      const scale = 1.62;
      const footX = width * 0.5;
      const footY = height * 0.85;
      const weaponOverride =
        mockFighter.state === 'attack' ? mockFighter.currentMove?.weaponOverride : undefined;
      const skel = solveSkeletonPoints(
        footX,
        footY,
        facing,
        scale * def.stats.scale,
        mockFighter.currentPose,
        weaponOverride ?? def.weapon
      );

      updateScarfPhysics(
        mockFighter.scarfNodes,
        skel.neck.x,
        skel.neck.y,
        facing,
        -facing * 42,
        dtSec
      );

      for (const tp of mockFighter.weaponTrail) {
        tp.alpha -= dtSec * 6.5;
      }
      mockFighter.weaponTrail = mockFighter.weaponTrail.filter((t) => t.alpha > 0.04);

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, width, height);

      // Subtle 2.5D pedestal glow disc under feet
      const aura = ctx.createRadialGradient(footX, footY, 6, footX, footY, 74);
      aura.addColorStop(0, def.colors.glow);
      aura.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.ellipse(footX, footY + 4, 72, 20, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = 'rgba(255,255,255,0.12)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.ellipse(footX, footY + 4, 54, 14, 0, 0, Math.PI * 2);
      ctx.stroke();

      drawHighDetailFighterModel({
        ctx,
        archetypeId,
        footScreenX: footX,
        footScreenY: footY,
        facing,
        scale,
        timeMs: mockFighter.animTimeMs,
        pose: mockFighter.currentPose,
        scarfNodes: mockFighter.scarfNodes,
        weaponOverride,
        weaponTrail: mockFighter.weaponTrail,
        isPlayer: true,
        recordTrail:
          mockFighter.state === 'attack' && mockFighter.movePhase === 'active',
      });

      ctx.restore();
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [archetypeId, facing, width, height, showcaseAttack]);

  return (
    <canvas
      ref={canvasRef}
      style={{ width, height }}
      className="block pointer-events-none"
    />
  );
}
