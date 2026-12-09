/**
 * Physics & Kinematics System for Eclipse Archimedes.
 * Handles world configuration, shared collider binding, platform carry, block pushing,
 * patrol body movement, gravity inversion, pressure plates, and door mechanics.
 */
import { PHYSICS_CONFIG } from "../config/constants.js";
import { AudioEngine } from "../services/audio.js";

function carryRiderOnPlatform(rider, plat) {
  if (rider.body && plat.body && rider.body.touching.down && plat.body.touching.up) {
    rider.x += plat.body.deltaX();
  }
}

function onPlayerTouchBlock(player, block) {
  if (!player.body || !block.body) return;
  if (player.body.touching.right && block.body.touching.left) {
    block.body.setVelocityX(PHYSICS_CONFIG.PUSH_ASSIST_SPEED);
  } else if (player.body.touching.left && block.body.touching.right) {
    block.body.setVelocityX(-PHYSICS_CONFIG.PUSH_ASSIST_SPEED);
  }
}

export const PhysicsSystem = {
  configureWorld(scene, worldW, worldH) {
    scene.physics.world.setBounds(0, 0, worldW, worldH + PHYSICS_CONFIG.WORLD_BOTTOM_PADDING);
    scene.physics.world.gravity.y = PHYSICS_CONFIG.GRAVITY_Y;
  },

  /**
   * Shared helper to bind standard world colliders (solids, sun/moon/moving platforms, doors)
   * to any dynamic sprite or physics group without duplicating loops.
   */
  bindWorldColliders(scene, target, world) {
    scene.physics.add.collider(target, world.solidsGroup);
    world.sunPlatforms.forEach((p) => scene.physics.add.collider(target, p));
    world.moonPlatforms.forEach((p) => scene.physics.add.collider(target, p));
    world.movingPlatforms.forEach((p) => {
      scene.physics.add.collider(target, p, carryRiderOnPlatform);
    });
    world.doors.forEach((d) => scene.physics.add.collider(target, d));
  },

  setupAllCollisions(scene, playerSprite, world, callbacks) {
    // Player vs world geometry
    this.bindWorldColliders(scene, playerSprite, world);

    // Falling blocks trigger on top touch
    world.fallingBlocks.forEach((fb) => {
      scene.physics.add.collider(playerSprite, fb, () => {
        if (fb._state === "idle" && playerSprite.body.touching.down && fb.body.touching.up) {
          callbacks.onStepFallingBlock(fb);
        }
      });
    });

    // Push & Gravity blocks vs world and player
    const blockGroups = [world.pushBlocks, world.gravityBlocks];
    blockGroups.forEach((grp) => {
      this.bindWorldColliders(scene, grp, world);
      scene.physics.add.collider(playerSprite, grp, onPlayerTouchBlock);
    });
    scene.physics.add.collider(world.pushBlocks, world.pushBlocks);
    scene.physics.add.collider(world.gravityBlocks, world.gravityBlocks);
    scene.physics.add.collider(world.pushBlocks, world.gravityBlocks);

    // Hazards
    scene.physics.add.overlap(playerSprite, world.spikesGroup, () => callbacks.onHazardHit());
    world.saws.forEach((saw) => {
      scene.physics.add.overlap(playerSprite, saw, () => callbacks.onHazardHit());
    });

    // Checkpoints, Crystals, Portal
    world.checkpoints.forEach((cp) => {
      scene.physics.add.overlap(playerSprite, cp, () => callbacks.onCheckpoint(cp));
    });
    world.crystals.forEach((cr) => {
      scene.physics.add.overlap(playerSprite, cr, () => callbacks.onCollectCrystal(cr));
    });
    scene.physics.add.overlap(playerSprite, world.portal, () => callbacks.onReachPortal());
  },

  /**
   * Shared patrol movement used by both moving platforms and patrolling saw traps.
   */
  movePatrolBody(sprite, cfg, stopAtTurnaround = false) {
    const tx = cfg.goingToEnd ? cfg.toX : cfg.startX;
    const ty = cfg.goingToEnd ? cfg.toY : cfg.startY;
    const dist = Phaser.Math.Distance.Between(sprite.x, sprite.y, tx, ty);

    if (dist < 5) {
      cfg.goingToEnd = !cfg.goingToEnd;
      if (stopAtTurnaround) {
        sprite.body.setVelocity(0, 0);
        return;
      }
    }

    const nextTx = cfg.goingToEnd ? cfg.toX : cfg.startX;
    const nextTy = cfg.goingToEnd ? cfg.toY : cfg.startY;
    const angle = Phaser.Math.Angle.Between(sprite.x, sprite.y, nextTx, nextTy);
    sprite.body.setVelocity(Math.cos(angle) * cfg.speed, Math.sin(angle) * cfg.speed);
  },

  applyGravityBlocksMode(gravityBlocks, moonActive) {
    gravityBlocks.children.iterate((gb) => {
      if (!gb || !gb.body) return;
      if (moonActive) {
        gb.body.setGravityY(PHYSICS_CONFIG.GRAVITY_BLOCK_LIFT_Y);
        gb.setTint(0xbce8ff);
      } else {
        gb.body.setGravityY(0);
        gb.clearTint();
      }
    });
  },

  evaluatePressurePlates(plates, dynamicBodies, signalStates) {
    plates.forEach((pl) => {
      const prev = pl._active;
      const px = pl.x;
      const py = pl.y;
      let pressed = false;
      for (const obj of dynamicBodies) {
        if (
          Math.abs(obj.x - px) < PHYSICS_CONFIG.PLATE_TRIGGER_DX &&
          Math.abs(obj.y - py) < PHYSICS_CONFIG.PLATE_TRIGGER_DY
        ) {
          pressed = true;
          break;
        }
      }
      pl._active = pressed;
      signalStates[pl._id] = pressed;
      if (pressed !== prev) {
        pl.setTexture(pressed ? "plate_down" : "plate_up");
        AudioEngine.playDoor();
      }
    });
  },

  updateDoors(scene, doors, { sunActive, eclipseActive, isSignalActive }) {
    doors.forEach((door) => {
      const cfg = door._cfg;
      let shouldOpen = false;
      if (cfg.type === "mech") {
        shouldOpen = isSignalActive(cfg.linkId);
      } else if (cfg.type === "sun") {
        shouldOpen = sunActive && (!cfg.linkId || isSignalActive(cfg.linkId));
      } else if (cfg.type === "eclipse") {
        shouldOpen = cfg.linkId ? isSignalActive(cfg.linkId) : eclipseActive;
      }

      if (shouldOpen !== door._isOpen) {
        door._isOpen = shouldOpen;
        door.body.enable = !shouldOpen;
        scene.tweens.add({
          targets: door,
          y: shouldOpen ? door._openY : door._closedY,
          duration: 320,
          ease: "Cubic.easeOut",
        });
      }
    });
  },

  updateMovingPlatforms(movingPlatforms, { sunActive, moonActive, isSignalActive }) {
    movingPlatforms.forEach((mp) => {
      const c = mp._cfg;
      const modeOk =
        c.mode === "always" || (c.mode === "sun" && sunActive) || (c.mode === "moon" && moonActive);
      const linkOk = !c.linkId || isSignalActive(c.linkId);

      if (!modeOk || !linkOk) {
        mp.body.setVelocity(0, 0);
        return;
      }
      this.movePatrolBody(mp, c, true);
    });
  },
};
