/**
 * Enemy & Trap Hazard Entities (Patrolling Saw-Gears, Spikes, Crumbling Falling Blocks).
 */
import { TEXTURE_KEYS } from "../config/constants.js";
import { PhysicsSystem } from "../physics/PhysicsSystem.js";

export const EnemyHazards = {
  createSpikeStrip(spikesGroup, cfg) {
    const count = cfg.count || 1;
    for (let i = 0; i < count; i++) {
      const s = spikesGroup.create(cfg.x + i * 40 + 20, cfg.y + 11, TEXTURE_KEYS.SPIKES).setDepth(4);
      s.body.setSize(34, 14);
      s.body.setOffset(3, 8);
    }
  },

  createSawTrap(scene, cfg) {
    const saw = scene.physics.add.sprite(cfg.x, cfg.y, TEXTURE_KEYS.SAW_TRAP).setDepth(8);
    saw.body.setCircle(18, 4, 4);
    saw.body.setAllowGravity(false);
    saw.body.setImmovable(true);
    saw._cfg = {
      startX: cfg.x,
      startY: cfg.y,
      toX: cfg.toX,
      toY: cfg.toY,
      speed: cfg.speed || 130,
      goingToEnd: true,
    };
    return saw;
  },

  createFallingBlock(scene, cfg) {
    const fb = scene.physics.add.sprite(cfg.x + 24, cfg.y + 14, TEXTURE_KEYS.FALLING_BLOCK).setDepth(5);
    fb.body.setImmovable(true);
    fb.body.setAllowGravity(false);
    fb._origin = { x: cfg.x + 24, y: cfg.y + 14 };
    fb._state = "idle"; // idle | shaking | falling
    return fb;
  },

  triggerFallingBlock(scene, fb) {
    if (!fb || fb._state !== "idle") return;
    fb._state = "shaking";
    scene.tweens.add({
      targets: fb,
      x: fb._origin.x + 3,
      duration: 55,
      yoyo: true,
      repeat: 6,
      onComplete: () => {
        if (!fb.scene) return;
        fb._state = "falling";
        fb.body.setImmovable(false);
        fb.body.setAllowGravity(true);
        scene.time.delayedCall(2800, () => {
          if (!fb.scene) return;
          fb.body.setAllowGravity(false);
          fb.body.setImmovable(true);
          fb.body.setVelocity(0, 0);
          fb.setPosition(fb._origin.x, fb._origin.y);
          fb._state = "idle";
        });
      },
    });
  },

  updateSaws(saws, dt, speedScale = 1) {
    saws.forEach((saw) => {
      saw.rotation += 7.5 * dt;
      PhysicsSystem.movePatrolBody(saw, saw._cfg, false, speedScale);
    });
  },
};
