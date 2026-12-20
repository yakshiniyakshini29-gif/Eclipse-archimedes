/**
 * Laser Puzzle System for Eclipse Archimedes.
 * Supports horizontal, vertical, and rotating laser emitters,
 * laser activation switches, interactive reflective mirrors,
 * laser receivers, laser-powered doors, and beam collision detection.
 */
import { PLAYER_CONFIG, TEXTURE_KEYS } from "../config/constants.js";
import { AudioEngine } from "../services/audio.js";
import { spawnBurst } from "../utils/fx.js";

const MAX_BOUNCES = 6;
const DEFAULT_MAX_DIST = 1600;
const MIRROR_HALF_LEN = 20;
const RECEIVER_HIT_RADIUS = 17;
const LASER_INTERACT_RANGE = PLAYER_CONFIG.LEVER_INTERACT_RANGE + 14;

function rayVsAABB(ox, oy, dx, dy, box) {
  let tMin = 0.001;
  let tMax = DEFAULT_MAX_DIST;

  if (Math.abs(dx) < 1e-6) {
    if (ox < box.minX || ox > box.maxX) return null;
  } else {
    const invD = 1 / dx;
    let t1 = (box.minX - ox) * invD;
    let t2 = (box.maxX - ox) * invD;
    if (t1 > t2) [t1, t2] = [t2, t1];
    tMin = Math.max(tMin, t1);
    tMax = Math.min(tMax, t2);
    if (tMin > tMax) return null;
  }

  if (Math.abs(dy) < 1e-6) {
    if (oy < box.minY || oy > box.maxY) return null;
  } else {
    const invD = 1 / dy;
    let t1 = (box.minY - oy) * invD;
    let t2 = (box.maxY - oy) * invD;
    if (t1 > t2) [t1, t2] = [t2, t1];
    tMin = Math.max(tMin, t1);
    tMax = Math.min(tMax, t2);
    if (tMin > tMax) return null;
  }

  return tMin >= 8 ? tMin : null;
}

function rayVsSegment(ox, oy, dx, dy, ax, ay, bx, by) {
  const sx = bx - ax;
  const sy = by - ay;
  const denom = dx * sy - dy * sx;
  if (Math.abs(denom) < 1e-6) return null;

  const qpx = ax - ox;
  const qpy = ay - oy;
  const t = (qpx * sy - qpy * sx) / denom;
  const u = (qpx * dy - qpy * dx) / denom;

  if (t > 4 && u >= 0 && u <= 1) {
    return t;
  }
  return null;
}

function rayVsCircle(ox, oy, dx, dy, cx, cy, r) {
  const fx = ox - cx;
  const fy = oy - cy;
  const b = 2 * (fx * dx + fy * dy);
  const c = fx * fx + fy * fy - r * r;
  const disc = b * b - 4 * c;
  if (disc < 0) return null;
  const sqrtD = Math.sqrt(disc);
  const t1 = (-b - sqrtD) * 0.5;
  if (t1 > 4) return t1;
  const t2 = (-b + sqrtD) * 0.5;
  return t2 > 4 ? t2 : null;
}

function pointToSegmentDist(px, py, x1, y1, x2, y2) {
  const vx = x2 - x1;
  const vy = y2 - y1;
  const lenSq = vx * vx + vy * vy;
  if (lenSq < 1e-6) return Phaser.Math.Distance.Between(px, py, x1, y1);
  let t = ((px - x1) * vx + (py - y1) * vy) / lenSq;
  t = Math.max(0, Math.min(1, t));
  const projX = x1 + t * vx;
  const projY = y1 + t * vy;
  return Phaser.Math.Distance.Between(px, py, projX, projY);
}

export const LaserPuzzleSystem = {
  build(scene, levelData, signalStates) {
    const gfx = scene.add.graphics().setDepth(9);
    const emitters = [];
    const mirrors = [];
    const receivers = [];
    const switches = [];

    // 1. Laser Activation Switches
    (levelData.laserSwitches || []).forEach((sw) => {
      const initActive = sw.active !== undefined ? !!sw.active : false;
      const sp = scene.add
        .image(sw.x, sw.y, initActive ? TEXTURE_KEYS.LASER_SWITCH_ON : TEXTURE_KEYS.LASER_SWITCH_OFF)
        .setDepth(5)
        .setInteractive({ useHandCursor: true });

      const glow = scene.add
        .circle(sw.x, sw.y, 19, initActive ? 0x6dffb8 : 0xff6884, 0.14)
        .setDepth(4);

      const label = scene.add
        .text(sw.x, sw.y - 24, sw.label || "LASER", {
          fontSize: "9px",
          fontStyle: "bold",
          color: initActive ? "#6dffb8" : "#ff9fb2",
        })
        .setOrigin(0.5)
        .setDepth(5);

      sp._id = sw.id;
      sp._active = initActive;
      sp._glow = glow;
      sp._label = label;
      sp._entityKind = "laserSwitch";
      signalStates[sw.id] = initActive;

      sp.on("pointerdown", () => {
        if (scene.isLevelOver || scene.isPaused || !scene.playerController) return;
        const dist = Phaser.Math.Distance.Between(
          scene.playerController.x,
          scene.playerController.y,
          sp.x,
          sp.y
        );
        if (dist <= LASER_INTERACT_RANGE + 48) {
          this.toggleSwitch(scene, sp, signalStates);
        } else {
          scene.onGearToast && scene.onGearToast("Move closer to toggle Laser Switch!", 1200);
        }
      });

      switches.push(sp);
    });

    // 2. Reflective Mirrors
    (levelData.mirrors || []).forEach((m) => {
      const angles = Array.isArray(m.angles) && m.angles.length > 0 ? m.angles : [45, 135, 0, 90];
      const startAngle = m.angle !== undefined ? m.angle : angles[0];
      let angleIdx = angles.indexOf(startAngle);
      if (angleIdx < 0) angleIdx = 0;

      const sp = scene.add
        .image(m.x, m.y, TEXTURE_KEYS.LASER_MIRROR)
        .setDepth(6)
        .setAngle(startAngle)
        .setInteractive({ useHandCursor: true });

      const glow = scene.add
        .circle(m.x, m.y, 23, 0x72f2ff, 0.08)
        .setStrokeStyle(1.4, 0x72f2ff, 0.35)
        .setDepth(5);

      sp._id = m.id || `mirror_${mirrors.length}`;
      sp._angles = angles;
      sp._angleIdx = angleIdx;
      sp._angleDeg = startAngle;
      sp._glow = glow;
      sp._entityKind = "mirror";

      sp.on("pointerdown", () => {
        if (scene.isLevelOver || scene.isPaused || !scene.playerController) return;
        const dist = Phaser.Math.Distance.Between(
          scene.playerController.x,
          scene.playerController.y,
          sp.x,
          sp.y
        );
        if (dist <= LASER_INTERACT_RANGE + 64) {
          this.rotateMirror(scene, sp);
        } else {
          scene.onGearToast && scene.onGearToast("Move closer to rotate Reflective Mirror!", 1200);
        }
      });

      mirrors.push(sp);
    });

    // 3. Laser Receivers (power laser doors / mechanisms)
    (levelData.laserReceivers || []).forEach((rc) => {
      const sp = scene.add.image(rc.x, rc.y, TEXTURE_KEYS.LASER_RECEIVER).setDepth(5);
      const glow = scene.add.circle(rc.x, rc.y, 21, 0x72f2ff, 0.14).setDepth(4);
      const linkId = rc.linkId || rc.id;
      signalStates[linkId] = false;

      receivers.push({
        id: rc.id,
        linkId,
        x: rc.x,
        y: rc.y,
        sprite: sp,
        glow,
        powered: false,
        holdRemaining: 0,
        holdSec: rc.holdSec || 0.25,
      });
    });

    // 4. Laser Emitters (horizontal / vertical / rotating)
    (levelData.lasers || []).forEach((lz) => {
      const mode = lz.mode || lz.type || "horizontal";
      let baseAngle = 0;
      if (lz.angle !== undefined) {
        baseAngle = lz.angle;
      } else if (mode === "vertical") {
        baseAngle = lz.dir === "up" ? -90 : 90;
      } else if (mode === "horizontal") {
        baseAngle = lz.dir === "left" ? 180 : 0;
      }

      const sp = scene.add
        .image(lz.x, lz.y, TEXTURE_KEYS.LASER_EMITTER)
        .setDepth(6)
        .setAngle(baseAngle);

      const coreGlow = scene.add
        .circle(lz.x, lz.y, 12, lz.harmless ? 0x72f2ff : 0xff4b6e, 0.25)
        .setDepth(5);

      const rotSpeed = lz.rotSpeed !== undefined ? lz.rotSpeed : mode === "rotating" ? 42 : 0;
      const minAngle = lz.minAngle !== undefined ? lz.minAngle : null;
      const maxAngle = lz.maxAngle !== undefined ? lz.maxAngle : null;

      emitters.push({
        id: lz.id || `laser_${emitters.length}`,
        mode,
        x: lz.x,
        y: lz.y,
        angleDeg: baseAngle,
        rotSpeed,
        sweepDir: 1,
        minAngle,
        maxAngle,
        harmless: !!lz.harmless,
        color: lz.color || (lz.harmless ? 0x55ebff : 0xff3b64),
        maxDist: lz.maxDist || DEFAULT_MAX_DIST,
        linkId: lz.linkId || null,
        invertLink: !!lz.invertLink,
        defaultActive: lz.defaultActive !== undefined ? !!lz.defaultActive : true,
        active: true,
        sprite: sp,
        coreGlow,
      });
    });

    return {
      gfx,
      emitters,
      mirrors,
      receivers,
      switches,
      activeSegments: [],
    };
  },

  toggleSwitch(scene, sw, signalStates) {
    sw._active = !sw._active;
    signalStates[sw._id] = sw._active;
    sw.setTexture(sw._active ? TEXTURE_KEYS.LASER_SWITCH_ON : TEXTURE_KEYS.LASER_SWITCH_OFF);
    if (sw._glow) {
      sw._glow.setFillStyle(sw._active ? 0x6dffb8 : 0xff6884, sw._active ? 0.34 : 0.14);
    }
    if (sw._label) {
      sw._label.setColor(sw._active ? "#6dffb8" : "#ff9fb2");
    }
    AudioEngine.playLaserActivate();
    spawnBurst(scene, sw.x, sw.y, sw._active ? 0x6dffb8 : 0xff6884, 14);
    return true;
  },

  rotateMirror(scene, mirror) {
    mirror._angleIdx = (mirror._angleIdx + 1) % mirror._angles.length;
    const nextAngle = mirror._angles[mirror._angleIdx];
    mirror._angleDeg = nextAngle;
    scene.tweens.add({
      targets: mirror,
      angle: nextAngle,
      duration: 140,
      ease: "Cubic.easeOut",
    });
    if (mirror._glow) {
      scene.tweens.add({
        targets: mirror._glow,
        scale: 1.25,
        duration: 140,
        yoyo: true,
      });
    }
    AudioEngine.playLaserRedirect();
    spawnBurst(scene, mirror.x, mirror.y, 0x72f2ff, 10);
    return true;
  },

  tryInteractNearest(scene, laserSystem, px, py, signalStates) {
    if (!laserSystem) return false;
    for (const sw of laserSystem.switches || []) {
      if (Phaser.Math.Distance.Between(px, py, sw.x, sw.y) <= LASER_INTERACT_RANGE) {
        return this.toggleSwitch(scene, sw, signalStates);
      }
    }
    for (const m of laserSystem.mirrors || []) {
      if (Phaser.Math.Distance.Between(px, py, m.x, m.y) <= LASER_INTERACT_RANGE) {
        return this.rotateMirror(scene, m);
      }
    }
    return false;
  },

  getHintForNearest(laserSystem, px, py) {
    if (!laserSystem) return null;
    for (const sw of laserSystem.switches || []) {
      if (Phaser.Math.Distance.Between(px, py, sw.x, sw.y) <= LASER_INTERACT_RANGE) {
        return { x: sw.x, y: sw.y - 38, label: sw._active ? "DISABLE LASER" : "ENABLE LASER" };
      }
    }
    for (const m of laserSystem.mirrors || []) {
      if (Phaser.Math.Distance.Between(px, py, m.x, m.y) <= LASER_INTERACT_RANGE) {
        return { x: m.x, y: m.y - 38, label: "ROTATE MIRROR" };
      }
    }
    return null;
  },

  _collectBlockers(world) {
    const boxes = [];
    const pushObj = (obj) => {
      if (!obj || !obj.active || !obj.body) return;
      boxes.push({
        minX: obj.body.x,
        minY: obj.body.y,
        maxX: obj.body.x + obj.body.width,
        maxY: obj.body.y + obj.body.height,
      });
    };

    if (world.solidsGroup) {
      world.solidsGroup.children.iterate((s) => pushObj(s));
    }
    (world.doors || []).forEach((d) => {
      if (!d._isOpen) pushObj(d);
    });
    if (world.pushBlocks) {
      world.pushBlocks.children.iterate((b) => pushObj(b));
    }
    if (world.gravityBlocks) {
      world.gravityBlocks.children.iterate((g) => pushObj(g));
    }
    return boxes;
  },

  update(scene, world, worldDt, signalStates, playerSprite, onLaserHit) {
    const sys = world && world.laserSystem;
    if (!sys || !sys.gfx) return;

    sys.gfx.clear();
    sys.activeSegments = [];

    const hitReceivers = new Set();
    const blockers = this._collectBlockers(world);
    const hitPoints = [];

    sys.emitters.forEach((em) => {
      // Determine emitter active state from linkId if configured
      let isOn = em.defaultActive;
      if (em.linkId) {
        const sig = !!signalStates[em.linkId];
        isOn = em.invertLink ? !sig : sig;
      }
      em.active = isOn;
      em.coreGlow.setAlpha(isOn ? 0.36 : 0.08);
      em.sprite.setAlpha(isOn ? 1 : 0.55);

      // Update angle for rotating emitters (affected by worldDt / Time Slow!)
      if (isOn && (em.mode === "rotating" || em.rotSpeed !== 0)) {
        em.angleDeg += em.rotSpeed * em.sweepDir * worldDt;
        if (em.minAngle !== null && em.maxAngle !== null) {
          if (em.angleDeg >= em.maxAngle) {
            em.angleDeg = em.maxAngle;
            em.sweepDir = -1;
          } else if (em.angleDeg <= em.minAngle) {
            em.angleDeg = em.minAngle;
            em.sweepDir = 1;
          }
        } else {
          em.angleDeg = ((em.angleDeg % 360) + 360) % 360;
        }
        em.sprite.setAngle(em.angleDeg);
      }

      if (!isOn) return;

      // Cast ray with up to MAX_BOUNCES reflections
      const rad = Phaser.Math.DegToRad(em.angleDeg);
      let dx = Math.cos(rad);
      let dy = Math.sin(rad);
      let ox = em.x + dx * 16;
      let oy = em.y + dy * 16;
      let ignoreMirrorId = null;

      for (let bounce = 0; bounce <= MAX_BOUNCES; bounce += 1) {
        let bestT = em.maxDist;
        let hitType = null;
        let hitMirror = null;
        let hitReceiver = null;

        // Blockers (walls, closed doors, pushable blocks)
        for (const box of blockers) {
          const t = rayVsAABB(ox, oy, dx, dy, box);
          if (t !== null && t < bestT) {
            bestT = t;
            hitType = "blocker";
          }
        }

        // Reflective Mirrors
        for (const m of sys.mirrors) {
          if (m._id === ignoreMirrorId) continue;
          const mRad = Phaser.Math.DegToRad(m._angleDeg);
          const tx = Math.cos(mRad) * MIRROR_HALF_LEN;
          const ty = Math.sin(mRad) * MIRROR_HALF_LEN;
          const t = rayVsSegment(ox, oy, dx, dy, m.x - tx, m.y - ty, m.x + tx, m.y + ty);
          if (t !== null && t < bestT) {
            bestT = t;
            hitType = "mirror";
            hitMirror = m;
          }
        }

        // Laser Receivers
        for (const rc of sys.receivers) {
          const t = rayVsCircle(ox, oy, dx, dy, rc.x, rc.y, RECEIVER_HIT_RADIUS);
          if (t !== null && t < bestT) {
            bestT = t;
            hitType = "receiver";
            hitReceiver = rc;
          }
        }

        const ex = ox + dx * bestT;
        const ey = oy + dy * bestT;

        sys.activeSegments.push({
          x1: ox,
          y1: oy,
          x2: ex,
          y2: ey,
          color: em.color,
          harmless: em.harmless,
          emitterId: em.id,
        });
        hitPoints.push({ x: ex, y: ey, color: em.color });

        if (hitType === "receiver" && hitReceiver) {
          hitReceivers.add(hitReceiver.id);
          break;
        }

        if (hitType === "mirror" && hitMirror) {
          const mRad = Phaser.Math.DegToRad(hitMirror._angleDeg);
          let nx = -Math.sin(mRad);
          let ny = Math.cos(mRad);
          let dot = dx * nx + dy * ny;
          if (dot > 0) {
            nx = -nx;
            ny = -ny;
            dot = -dot;
          }
          dx = dx - 2 * dot * nx;
          dy = dy - 2 * dot * ny;
          const mag = Math.hypot(dx, dy) || 1;
          dx /= mag;
          dy /= mag;
          ox = ex;
          oy = ey;
          ignoreMirrorId = hitMirror._id;
          continue;
        }

        break;
      }
    });

    // Update Laser Receivers & Signals
    sys.receivers.forEach((rc) => {
      const wasPowered = rc.powered;
      if (hitReceivers.has(rc.id)) {
        rc.powered = true;
        rc.holdRemaining = rc.holdSec;
      } else if (rc.holdRemaining > 0) {
        rc.holdRemaining = Math.max(0, rc.holdRemaining - worldDt);
        if (rc.holdRemaining <= 0) rc.powered = false;
      } else {
        rc.powered = false;
      }

      signalStates[rc.linkId] = rc.powered;
      if (rc.powered && !wasPowered) {
        AudioEngine.playLaserReceiver();
        spawnBurst(scene, rc.x, rc.y, 0x6dffb8, 14);
      }
      rc.glow.setFillStyle(rc.powered ? 0x6dffb8 : 0x72f2ff, rc.powered ? 0.42 : 0.14);
      rc.sprite.setTint(rc.powered ? 0x8dffcb : 0xffffff);
    });

    // Draw beam glow, core & endpoints
    sys.activeSegments.forEach((seg) => {
      sys.gfx.lineStyle(10, seg.color, 0.18);
      sys.gfx.lineBetween(seg.x1, seg.y1, seg.x2, seg.y2);

      sys.gfx.lineStyle(5, seg.color, 0.45);
      sys.gfx.lineBetween(seg.x1, seg.y1, seg.x2, seg.y2);

      sys.gfx.lineStyle(2, 0xffffff, 0.92);
      sys.gfx.lineBetween(seg.x1, seg.y1, seg.x2, seg.y2);
    });

    hitPoints.forEach((pt) => {
      sys.gfx.fillStyle(pt.color, 0.55);
      sys.gfx.fillCircle(pt.x, pt.y, 5.5);
      sys.gfx.fillStyle(0xffffff, 0.9);
      sys.gfx.fillCircle(pt.x, pt.y, 2.5);
    });

    // Player beam collision check
    if (playerSprite && playerSprite.active && onLaserHit) {
      const px = playerSprite.x;
      const py = playerSprite.y;
      for (const seg of sys.activeSegments) {
        if (seg.harmless) continue;
        if (pointToSegmentDist(px, py, seg.x1, seg.y1, seg.x2, seg.y2) <= 13) {
          onLaserHit(seg);
          break;
        }
      }
    }
  },
};
