/**
 * Mechanical Enemies & AI System for Eclipse Archimedes.
 * Implements patrolling automata, flying mechanical drones, and stationary laser turrets
 * with predictable telegraphs, player detection, stomp/avoidance mechanics, and animations.
 */
import { ANIM_KEYS, GRAVITY_DEFS, PLAYER_CONFIG, TEXTURE_KEYS } from "../config/constants.js";
import { AudioEngine } from "../services/audio.js";
import { spawnBurst } from "../utils/fx.js";

function raycastWalls(ox, oy, dx, dy, maxDist, blockers) {
  let best = maxDist;
  for (const box of blockers) {
    let tMin = 0.001;
    let tMax = best;
    if (Math.abs(dx) < 1e-6) {
      if (ox < box.minX || ox > box.maxX) continue;
    } else {
      const inv = 1 / dx;
      let t1 = (box.minX - ox) * inv;
      let t2 = (box.maxX - ox) * inv;
      if (t1 > t2) [t1, t2] = [t2, t1];
      tMin = Math.max(tMin, t1);
      tMax = Math.min(tMax, t2);
      if (tMin > tMax) continue;
    }
    if (Math.abs(dy) < 1e-6) {
      if (oy < box.minY || oy > box.maxY) continue;
    } else {
      const inv = 1 / dy;
      let t1 = (box.minY - oy) * inv;
      let t2 = (box.maxY - oy) * inv;
      if (t1 > t2) [t1, t2] = [t2, t1];
      tMin = Math.max(tMin, t1);
      tMax = Math.min(tMax, t2);
      if (tMin > tMax) continue;
    }
    if (tMin >= 8 && tMin < best) best = tMin;
  }
  return best;
}

function pointSegDist(px, py, x1, y1, x2, y2) {
  const vx = x2 - x1;
  const vy = y2 - y1;
  const lenSq = vx * vx + vy * vy;
  if (lenSq < 1e-6) return Phaser.Math.Distance.Between(px, py, x1, y1);
  const t = Math.max(0, Math.min(1, ((px - x1) * vx + (py - y1) * vy) / lenSq));
  return Phaser.Math.Distance.Between(px, py, x1 + t * vx, y1 + t * vy);
}

export const MechanicalEnemies = {
  build(scene, configs) {
    const gfx = scene.add.graphics().setDepth(8);
    const list = [];

    (configs || []).forEach((cfg, idx) => {
      const type = cfg.type || "patrol"; // "patrol" | "flyer" | "turret"
      const tex =
        type === "flyer"
          ? TEXTURE_KEYS.ENEMY_FLYER
          : type === "turret"
            ? TEXTURE_KEYS.ENEMY_TURRET
            : TEXTURE_KEYS.ENEMY_PATROL;

      const sp = scene.physics.add.sprite(cfg.x, cfg.y, tex).setDepth(7);
      sp.body.setAllowGravity(false);
      sp.body.setImmovable(true);

      const minX = cfg.minX !== undefined ? cfg.minX : Math.min(cfg.x, cfg.toX !== undefined ? cfg.toX : cfg.x + 120);
      const maxX = cfg.maxX !== undefined ? cfg.maxX : Math.max(cfg.x, cfg.toX !== undefined ? cfg.toX : cfg.x + 120);

      let enemy = {
        id: cfg.id || `enemy_${idx}`,
        type,
        sprite: sp,
        minX,
        maxX,
        baseY: cfg.y,
        speed: cfg.speed || (type === "flyer" ? 85 : 72),
        dir: cfg.dir === -1 || cfg.facing === "left" ? -1 : 1,
        detectRange: cfg.detectRange || (type === "turret" ? 340 : 195),
        alert: false,
        stunTimer: 0,
        phase: cfg.phase || idx * 1.1,
        hoverAmp: cfg.hoverAmp || 16,
        facing: cfg.facing || "left", // for turret
        turretState: "scan", // "scan" | "charge" | "fire" | "cooldown"
        stateTimer: 0,
        chargeSec: cfg.chargeSec || 0.8,
        fireSec: cfg.fireSec || 0.65,
        cooldownSec: cfg.cooldownSec || 1.15,
        beamRange: cfg.beamRange || 320,
        beamSeg: null,
        badge: null,
      };

      if (type === "patrol") {
        sp.body.setSize(28, 30);
        sp.play(ANIM_KEYS.ENEMY_PATROL_MOVE);
        sp.setFlipX(enemy.dir < 0);
      } else if (type === "flyer") {
        sp.body.setCircle(13, 7, 4);
        sp.play(ANIM_KEYS.ENEMY_FLYER_IDLE);
      } else if (type === "turret") {
        sp.body.setSize(28, 28);
        sp.play(ANIM_KEYS.ENEMY_TURRET_IDLE);
        sp.setFlipX(enemy.facing === "left");
      }

      enemy.badge = scene.add
        .text(cfg.x, cfg.y - 26, "", {
          fontSize: "10px",
          fontStyle: "bold",
          color: "#ff9fb2",
        })
        .setOrigin(0.5)
        .setDepth(8)
        .setVisible(false);

      list.push(enemy);
    });

    return { list, gfx };
  },

  _collectBlockers(world) {
    const boxes = [];
    if (world && world.solidsGroup) {
      world.solidsGroup.children.iterate((s) => {
        if (!s || !s.active || !s.body) return;
        boxes.push({
          minX: s.body.x,
          minY: s.body.y,
          maxX: s.body.x + s.body.width,
          maxY: s.body.y + s.body.height,
        });
      });
    }
    ((world && world.doors) || []).forEach((d) => {
      if (!d._isOpen && d.body) {
        boxes.push({
          minX: d.body.x,
          minY: d.body.y,
          maxX: d.body.x + d.body.width,
          maxY: d.body.y + d.body.height,
        });
      }
    });
    return boxes;
  },

  update(scene, world, worldDt, playerController, { onPlayerDamage, onPlayerStomp } = {}) {
    const sys = world && world.enemies;
    if (!sys || !sys.gfx || !playerController || !playerController.sprite) return;

    sys.gfx.clear();
    const ps = playerController.sprite;
    const px = ps.x;
    const py = ps.y;
    const blockers = this._collectBlockers(world);

    sys.list.forEach((en) => {
      const sp = en.sprite;
      if (!sp || !sp.active) return;

      // Sync animation playback speed with Time Slow
      if (sp.anims) {
        sp.anims.timeScale = scene.timeSlowActive ? 0.35 : 1;
      }

      if (en.stunTimer > 0) {
        en.stunTimer = Math.max(0, en.stunTimer - worldDt);
        sp.body.setVelocity(0, 0);
        sp.setTint(0x7aa2d4);
        sp.setAlpha(0.65);
        en.badge.setPosition(sp.x, sp.y - 26).setText("STUNNED").setColor("#9ef3ff").setVisible(true);
        if (en.stunTimer <= 0) {
          sp.clearTint();
          sp.setAlpha(1);
          en.badge.setVisible(false);
        }
        return;
      }

      const dist = Phaser.Math.Distance.Between(px, py, sp.x, sp.y);

      if (en.type === "patrol") {
        const canSee =
          dist <= en.detectRange &&
          Math.abs(py - sp.y) < 70 &&
          px >= en.minX - 24 &&
          px <= en.maxX + 24;

        if (canSee && !en.alert) {
          en.alert = true;
          AudioEngine.playEnemyAlert();
          en.badge.setText("! ALERT").setColor("#ff7b89").setVisible(true);
        } else if (!canSee && en.alert) {
          en.alert = false;
          en.badge.setVisible(false);
        }

        if (en.alert) {
          if (Math.abs(px - sp.x) > 8) {
            en.dir = px > sp.x ? 1 : -1;
          }
        }

        const moveSpeed = en.speed * (en.alert ? 1.4 : 1);
        sp.x += en.dir * moveSpeed * worldDt;
        if (sp.x >= en.maxX) {
          sp.x = en.maxX;
          en.dir = -1;
        } else if (sp.x <= en.minX) {
          sp.x = en.minX;
          en.dir = 1;
        }
        sp.setFlipX(en.dir < 0);
        en.badge.setPosition(sp.x, sp.y - 26);
      } else if (en.type === "flyer") {
        en.phase += worldDt * 3.2;
        const canSee = dist <= en.detectRange;
        if (canSee && !en.alert) {
          en.alert = true;
          AudioEngine.playEnemyAlert();
          en.badge.setText("! TRACK").setColor("#ffd166").setVisible(true);
        } else if (!canSee && en.alert) {
          en.alert = false;
          en.badge.setVisible(false);
        }

        sp.x += en.dir * en.speed * (en.alert ? 1.2 : 1) * worldDt;
        if (sp.x >= en.maxX) {
          sp.x = en.maxX;
          en.dir = -1;
        } else if (sp.x <= en.minX) {
          sp.x = en.minX;
          en.dir = 1;
        }

        const hoverY = en.baseY + Math.sin(en.phase) * en.hoverAmp;
        const swoopTarget = en.alert ? Phaser.Math.Clamp(py, en.baseY - 46, en.baseY + 46) : hoverY;
        sp.y = Phaser.Math.Linear(sp.y, swoopTarget, Math.min(1, worldDt * 4));
        sp.setFlipX(en.dir < 0);
        en.badge.setPosition(sp.x, sp.y - 26);
      } else if (en.type === "turret") {
        // Stationary Laser Enemy: auto-face player if configurable, predictably scan -> charge -> fire -> cooldown
        if (en.facing === "auto" || cfgAutoDir(en)) {
          en.dir = px >= sp.x ? 1 : -1;
          sp.setFlipX(en.dir < 0);
        } else {
          en.dir = en.facing === "right" ? 1 : -1;
        }

        const inLine =
          dist <= en.detectRange &&
          Math.abs(py - sp.y) < 56 &&
          (en.facing === "auto" || (en.dir > 0 ? px >= sp.x - 16 : px <= sp.x + 16));

        en.stateTimer += worldDt;
        en.beamSeg = null;

        if (en.turretState === "scan") {
          en.badge.setVisible(false);
          if (inLine && en.stateTimer >= 0.45) {
            en.turretState = "charge";
            en.stateTimer = 0;
            AudioEngine.playEnemyCharge();
          }
        } else if (en.turretState === "charge") {
          en.badge.setPosition(sp.x, sp.y - 26).setText("CHARGING").setColor("#ffd166").setVisible(true);
          const ox = sp.x + en.dir * 16;
          const oy = sp.y - 2;
          const maxL = raycastWalls(ox, oy, en.dir, 0, en.beamRange, blockers);
          const pulse = 0.35 + 0.35 * Math.sin(en.stateTimer * 24);
          sys.gfx.lineStyle(2, 0xffd166, pulse);
          sys.gfx.lineBetween(ox, oy, ox + en.dir * maxL, oy);

          if (en.stateTimer >= en.chargeSec) {
            en.turretState = "fire";
            en.stateTimer = 0;
            AudioEngine.playEnemyFire();
          }
        } else if (en.turretState === "fire") {
          en.badge.setPosition(sp.x, sp.y - 26).setText("FIRING").setColor("#ff5c7c").setVisible(true);
          const ox = sp.x + en.dir * 16;
          const oy = sp.y - 2;
          const maxL = raycastWalls(ox, oy, en.dir, 0, en.beamRange, blockers);
          const ex = ox + en.dir * maxL;
          en.beamSeg = { x1: ox, y1: oy, x2: ex, y2: oy };

          sys.gfx.lineStyle(9, 0xff3b64, 0.25);
          sys.gfx.lineBetween(ox, oy, ex, oy);
          sys.gfx.lineStyle(4, 0xff6b8b, 0.72);
          sys.gfx.lineBetween(ox, oy, ex, oy);
          sys.gfx.lineStyle(1.6, 0xffffff, 0.95);
          sys.gfx.lineBetween(ox, oy, ex, oy);

          if (pointSegDist(px, py, ox, oy, ex, oy) <= 13 && onPlayerDamage) {
            AudioEngine.playEnemyHit();
            onPlayerDamage();
          }

          if (en.stateTimer >= en.fireSec) {
            en.turretState = "cooldown";
            en.stateTimer = 0;
          }
        } else if (en.turretState === "cooldown") {
          en.badge.setVisible(false);
          if (en.stateTimer >= en.cooldownSec) {
            en.turretState = "scan";
            en.stateTimer = 0;
          }
        }
      }

      // Sync body with manual x/y motion
      if (sp.body) {
        sp.body.updateFromGameObject();
      }

      // Direct Player vs Enemy Collision & Stomp Avoidance check
      if (!playerController.isDead && dist < 34) {
        const halfW = (sp.body.width + ps.body.width) * 0.45;
        const halfH = (sp.body.height + ps.body.height) * 0.45;
        if (Math.abs(px - sp.x) < halfW && Math.abs(py - sp.y) < halfH) {
          const gDef = GRAVITY_DEFS[playerController.gravityDir] || GRAVITY_DEFS.down;
          // Downward velocity projected along gravity (positive = falling onto enemy)
          const velIntoFloor = ps.body.velocity.x * gDef.gx + ps.body.velocity.y * gDef.gy;
          const aboveEnemy =
            (playerController.gravityDir === "down" && py < sp.y - 6) ||
            (playerController.gravityDir === "up" && py > sp.y + 6);

          if (en.type !== "turret" && velIntoFloor > 25 && aboveEnemy) {
            // Fair stomp avoidance: stun mechanical enemy & bounce player up
            en.stunTimer = 2.6;
            en.alert = false;
            ps.body.setVelocity(
              playerController.gravityDir === "down" || playerController.gravityDir === "up"
                ? ps.body.velocity.x
                : -gDef.gx * PLAYER_CONFIG.JUMP_SPEED * 0.72,
              playerController.gravityDir === "down" || playerController.gravityDir === "up"
                ? -gDef.gy * PLAYER_CONFIG.JUMP_SPEED * 0.72
                : ps.body.velocity.y
            );
            AudioEngine.playEnemyStun();
            spawnBurst(scene, sp.x, sp.y - 8, 0xffe066, 14);
            if (onPlayerStomp) onPlayerStomp(en);
          } else if (onPlayerDamage) {
            AudioEngine.playEnemyHit();
            spawnBurst(scene, px, py, 0xff5c7c, 12);
            onPlayerDamage();
          }
        }
      }
    });
  },
};

function cfgAutoDir(en) {
  return en._isAuto === true;
}
