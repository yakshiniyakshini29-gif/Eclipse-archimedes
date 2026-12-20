/**
 * Enemy & Trap Hazard Entities:
 * - Floor & Ceiling Spikes, Moving Spike Traps, Timed Spike Traps (with warning animations)
 * - Patrolling Saw-Gears
 * - Crumbling Falling Blocks
 * All moving & timed hazards respect Chronos slow-motion time scaling.
 */
import { PHYSICS_CONFIG, TEXTURE_KEYS } from "../config/constants.js";
import { PhysicsSystem } from "../physics/PhysicsSystem.js";
import { AudioEngine } from "../services/audio.js";
import { spawnBurst } from "../utils/fx.js";

export const EnemyHazards = {
  /**
   * Creates static floor or ceiling spike strip.
   */
  createSpikeStrip(spikesGroup, cfg) {
    const count = cfg.count || 1;
    const isCeiling = cfg.orientation === "ceiling" || !!cfg.ceiling;
    for (let i = 0; i < count; i++) {
      const s = spikesGroup.create(cfg.x + i * 40 + 20, cfg.y + 11, TEXTURE_KEYS.SPIKES).setDepth(4);
      s.setFlipY(isCeiling);
      s.body.setSize(34, 14);
      s.body.setOffset(3, isCeiling ? 0 : 8);
      s._orientation = isCeiling ? "ceiling" : "floor";
    }
  },

  /**
   * Creates a moving spike carriage patrolling between (x, y) and (toX, toY).
   */
  createMovingSpike(scene, cfg) {
    const count = cfg.count || 1;
    const isCeiling = cfg.orientation === "ceiling" || !!cfg.ceiling;
    const w = count * 40;
    const sp = scene.add.tileSprite(cfg.x + w / 2, cfg.y + 11, w, 22, TEXTURE_KEYS.SPIKES).setDepth(6);
    sp.setFlipY(isCeiling);
    scene.physics.add.existing(sp, false);
    sp.body.setAllowGravity(false);
    sp.body.setImmovable(true);
    sp.body.setSize(Math.max(24, w - 6), 14);
    sp.body.setOffset(3, isCeiling ? 0 : 8);
    sp._orientation = isCeiling ? "ceiling" : "floor";
    sp._cfg = {
      startX: cfg.x + w / 2,
      startY: cfg.y + 11,
      toX: (cfg.toX !== undefined ? cfg.toX : cfg.x) + w / 2,
      toY: (cfg.toY !== undefined ? cfg.toY : cfg.y) + 11,
      speed: cfg.speed || 110,
      goingToEnd: true,
    };
    return sp;
  },

  /**
   * Creates a timed spike trap cycling: retracted -> warning -> extended -> retracted.
   */
  createTimedSpike(scene, cfg) {
    const count = cfg.count || 1;
    const isCeiling = cfg.orientation === "ceiling" || !!cfg.ceiling;
    const w = count * 40;
    const cx = cfg.x + w / 2;
    const baseY = cfg.y + 11;

    const basePlate = scene.add
      .rectangle(cx, isCeiling ? cfg.y + 3 : cfg.y + 19, w, 6, 0x3b425c)
      .setStrokeStyle(1, 0x7a85ab, 0.7)
      .setDepth(3);

    const warnBar = scene.add
      .rectangle(cx, isCeiling ? cfg.y + 5 : cfg.y + 17, w - 4, 4, 0xffaa33, 0)
      .setDepth(5);

    const sp = scene.add.tileSprite(cx, baseY, w, 22, TEXTURE_KEYS.SPIKES).setDepth(4);
    sp.setFlipY(isCeiling);
    scene.physics.add.existing(sp, false);
    sp.body.setAllowGravity(false);
    sp.body.setImmovable(true);
    sp.body.setSize(Math.max(24, w - 6), 14);
    sp.body.setOffset(3, isCeiling ? 0 : 8);

    const retractOffset = isCeiling ? -14 : 14;
    sp._orientation = isCeiling ? "ceiling" : "floor";
    sp._baseX = cx;
    sp._extendedY = baseY;
    sp._retractedY = baseY + retractOffset;
    sp._warnY = baseY + retractOffset * 0.65;
    sp._retractSec = cfg.retractSec || 1.6;
    sp._warnSec = cfg.warnSec || 0.75;
    sp._activeSec = cfg.activeSec || 1.5;
    sp._timer = cfg.phaseOffset || 0;
    sp._state = "retracted"; // retracted | warning | extended
    sp._basePlate = basePlate;
    sp._warnBar = warnBar;

    sp.y = sp._retractedY;
    sp.setAlpha(0.35);
    sp.body.enable = false;
    return sp;
  },

  updateTimedSpikes(scene, timedSpikes, worldDt) {
    (timedSpikes || []).forEach((sp) => {
      if (!sp || !sp.scene) return;
      sp._timer += worldDt;

      if (sp._state === "retracted") {
        if (sp._timer >= sp._retractSec) {
          sp._timer -= sp._retractSec;
          sp._state = "warning";
          sp.body.enable = false;
          sp.setAlpha(0.72);
          sp.y = sp._warnY;
          if (sp._warnBar) sp._warnBar.setFillStyle(0xffaa33, 0.85);
          AudioEngine.playSpikeWarn();
        }
      } else if (sp._state === "warning") {
        const pulse = Math.sin(sp._timer * 42);
        sp.x = sp._baseX + pulse * 2.2;
        if (sp._warnBar) {
          sp._warnBar.setFillStyle(0xff5c6c, 0.55 + 0.45 * Math.abs(pulse));
        }
        if (sp._timer >= sp._warnSec) {
          sp._timer -= sp._warnSec;
          sp._state = "extended";
          sp.x = sp._baseX;
          sp.y = sp._extendedY;
          sp.setAlpha(1);
          sp.body.enable = true;
          if (sp._warnBar) sp._warnBar.setFillStyle(0xff5c6c, 0);
          AudioEngine.playSpikeExtend();
          spawnBurst(scene, sp._baseX, sp._extendedY, 0xff8a65, 6);
        }
      } else if (sp._state === "extended") {
        if (sp._timer >= sp._activeSec) {
          sp._timer -= sp._activeSec;
          sp._state = "retracted";
          sp.y = sp._retractedY;
          sp.setAlpha(0.35);
          sp.body.enable = false;
          AudioEngine.playSpikeRetract();
        }
      }
    });
  },

  updateMovingSpikes(movingSpikes, speedScale = 1) {
    (movingSpikes || []).forEach((sp) => {
      if (!sp || !sp.body) return;
      PhysicsSystem.movePatrolBody(sp, sp._cfg, false, speedScale);
    });
  },

  createSawTrap(scene, cfg) {
    const isLarge = cfg.size === "large";
    const tex = isLarge ? TEXTURE_KEYS.BLADE_LARGE : TEXTURE_KEYS.SAW_TRAP;
    const isOrbit = (cfg.orbitRadius || 0) > 0;
    const startAngle = cfg.orbitStartAngle || 0;
    const radius = cfg.orbitRadius || 0;

    const initX = isOrbit ? cfg.x + Math.cos(startAngle) * radius : cfg.x;
    const initY = isOrbit ? cfg.y + Math.sin(startAngle) * radius : cfg.y;

    const saw = scene.physics.add.sprite(initX, initY, tex).setDepth(8);
    if (isLarge) {
      saw.body.setCircle(27, 5, 5);
    } else {
      saw.body.setCircle(18, 4, 4);
    }
    saw.body.setAllowGravity(false);
    saw.body.setImmovable(true);

    // Track rail / orbital ring visual
    const trackGfx = scene.add.graphics().setDepth(2);
    if (isOrbit) {
      trackGfx.lineStyle(2, 0x8f7444, 0.45);
      trackGfx.strokeCircle(cfg.x, cfg.y, radius);
      trackGfx.fillStyle(0x4d556e, 0.9);
      trackGfx.fillCircle(cfg.x, cfg.y, 7);
    } else if (cfg.toX !== cfg.x || cfg.toY !== cfg.y) {
      trackGfx.lineStyle(3, 0x2c334a, 0.85);
      trackGfx.lineBetween(cfg.x, cfg.y, cfg.toX, cfg.toY);
      trackGfx.lineStyle(1.4, 0xb8822e, 0.55);
      trackGfx.lineBetween(cfg.x, cfg.y, cfg.toX, cfg.toY);
    }

    saw._cfg = {
      startX: cfg.x,
      startY: cfg.y,
      toX: cfg.toX !== undefined ? cfg.toX : cfg.x,
      toY: cfg.toY !== undefined ? cfg.toY : cfg.y,
      speed: cfg.speed !== undefined ? cfg.speed : 130,
      rotSpeed: cfg.rotSpeed !== undefined ? cfg.rotSpeed : isLarge ? 6.0 : 8.0,
      isOrbit,
      orbitRadius: radius,
      orbitSpeed: cfg.orbitSpeed || 1.8,
      orbitAngle: startAngle,
      goingToEnd: true,
      sparkTimer: 0,
      trackGfx,
    };
    return saw;
  },

  createFallingBlock(scene, cfg) {
    const w = cfg.w || 48;
    const h = cfg.h || 28;
    const cx = cfg.x + w / 2;
    const cy = cfg.y + h / 2;
    const fb = scene.physics.add.sprite(cx, cy, TEXTURE_KEYS.FALLING_BLOCK).setDepth(5);
    if (cfg.w || cfg.h) {
      fb.setDisplaySize(w, h);
      fb.body.updateFromGameObject();
    }
    fb.body.setImmovable(true);
    fb.body.setAllowGravity(false);
    fb._origin = { x: cx, y: cy };
    fb._state = "idle"; // idle | shaking | falling
    fb._timer = 0;
    fb._fallVy = 0;
    return fb;
  },

  triggerFallingBlock(scene, fb) {
    if (!fb || fb._state !== "idle") return;
    fb._state = "shaking";
    fb._timer = 0;
    fb._fallVy = 0;
  },

  updateFallingBlocks(fallingBlocks, worldDt, speedScale = 1) {
    (fallingBlocks || []).forEach((fb) => {
      if (!fb || !fb.scene) return;

      if (fb._state === "shaking") {
        fb._timer += worldDt;
        const wobble = Math.sin(fb._timer * 55) * 3;
        fb.x = fb._origin.x + wobble;
        if (fb._timer >= 0.36) {
          fb.x = fb._origin.x;
          fb._state = "falling";
          fb._timer = 0;
          fb.body.setImmovable(false);
          fb.body.setAllowGravity(false);
        }
      } else if (fb._state === "falling") {
        fb._timer += worldDt;
        fb._fallVy = Math.min(720, fb._fallVy + PHYSICS_CONFIG.GRAVITY_Y * worldDt);
        fb.body.setVelocity(0, fb._fallVy * speedScale);
        if (fb._timer >= 2.8) {
          fb.body.setVelocity(0, 0);
          fb.body.setImmovable(true);
          fb.setPosition(fb._origin.x, fb._origin.y);
          fb._fallVy = 0;
          fb._timer = 0;
          fb._state = "idle";
        }
      }
    });
  },

  updateSaws(scene, saws, dt, speedScale = 1) {
    saws.forEach((saw) => {
      if (!saw || !saw.scene) return;
      const c = saw._cfg;
      saw.rotation += c.rotSpeed * dt;

      if (c.isOrbit) {
        c.orbitAngle += c.orbitSpeed * dt;
        const nx = c.startX + Math.cos(c.orbitAngle) * c.orbitRadius;
        const ny = c.startY + Math.sin(c.orbitAngle) * c.orbitRadius;
        saw.body.setVelocity(0, 0);
        saw.setPosition(nx, ny);
      } else if (c.speed > 0 && (c.toX !== c.startX || c.toY !== c.startY)) {
        PhysicsSystem.movePatrolBody(saw, c, false, speedScale);
      } else {
        saw.body.setVelocity(0, 0);
      }

      // Subtle mechanical spark particles on fast blades
      c.sparkTimer += dt;
      if (Math.abs(c.rotSpeed) >= 8 && c.sparkTimer >= 0.28) {
        c.sparkTimer = 0;
        spawnBurst(scene, saw.x, saw.y, 0xffaa55, 2);
      }
    });
  },
};
