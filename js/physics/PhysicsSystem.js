/**
 * Physics & Kinematics System for Eclipse Archimedes.
 * Handles world configuration, anti-tunneling, collision correction, moving platform rider stability,
 * patrol kinematics, gravity inversion, pressure plates, and door mechanics.
 */
import { PHYSICS_CONFIG, PLAYER_CONFIG } from "../config/constants.js";
import { AudioEngine } from "../services/audio.js";

function carryRiderOnPlatform(rider, plat) {
  if (!rider.body || !plat.body) return;
  if (rider.body.touching.down && plat.body.touching.up) {
    rider._standingPlatform = plat;
    rider._platformStickTimer = 0.08;

    const dx = plat.body.deltaX();
    if (dx !== 0) {
      rider.body.position.x += dx;
      rider.body.updateCenter();
      rider.x += dx;
    }

    // Match downward platform velocity to prevent micro-bouncing on descending lifts
    if (plat.body.velocity.y > 0 && rider.body.velocity.y >= 0) {
      rider.body.velocity.y = Math.max(rider.body.velocity.y, plat.body.velocity.y);
    }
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
    scene.physics.world.TILE_BIAS = PHYSICS_CONFIG.TILE_BIAS;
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
   * Keeps rider vertically snapped to a descending moving platform so coyote/ground detection stays stable.
   */
  stabilizeMovingPlatformRider(sprite, dt) {
    if (!sprite || !sprite.body) return false;
    const plat = sprite._standingPlatform;
    if (!plat || !plat.body || !plat.body.enable) {
      sprite._standingPlatform = null;
      sprite._platformStickTimer = 0;
      return false;
    }

    const horizOverlap =
      sprite.body.right > plat.body.left + 2 && sprite.body.left < plat.body.right - 2;

    if (!horizOverlap || sprite.body.velocity.y < -20) {
      sprite._standingPlatform = null;
      sprite._platformStickTimer = 0;
      return false;
    }

    if (sprite.body.touching.down && plat.body.touching.up) {
      sprite._platformStickTimer = 0.08;
      return true;
    }

    if (sprite._platformStickTimer > 0) {
      sprite._platformStickTimer = Math.max(0, sprite._platformStickTimer - dt);
      const gapY = plat.body.top - sprite.body.bottom;
      if (gapY >= -2 && gapY <= 8 && sprite.body.velocity.y >= 0) {
        sprite.body.position.y += gapY;
        sprite.body.updateCenter();
        sprite.y += gapY;
        sprite.body.velocity.y = Math.max(0, plat.body.velocity.y);
        return true;
      }
    }

    sprite._standingPlatform = null;
    return false;
  },

  /**
   * Head-bonk corner correction: if only the outer <= 8px of the player clips a ceiling corner
   * while jumping upward, gently nudge horizontally around the edge and preserve upward momentum.
   */
  tryHeadCornerCorrection(playerSprite, world, upwardVy) {
    const body = playerSprite.body;
    if (!body || !(body.blocked.up || body.touching.up) || upwardVy >= -60) return false;

    const obstacles = [];
    world.solidsGroup.children.iterate((s) => s && s.body && s.body.enable && obstacles.push(s.body));
    world.sunPlatforms.forEach((p) => p.body && p.body.enable && obstacles.push(p.body));
    world.moonPlatforms.forEach((p) => p.body && p.body.enable && obstacles.push(p.body));
    world.doors.forEach((d) => d.body && d.body.enable && obstacles.push(d.body));

    const maxNudge = PLAYER_CONFIG.CORNER_CORRECTION_PX;
    for (const ob of obstacles) {
      const verticalNear = Math.abs(body.top - ob.bottom) <= 6;
      if (!verticalNear) continue;

      const leftClip = ob.right - body.left;
      const rightClip = body.right - ob.left;

      if (leftClip > 0 && leftClip <= maxNudge) {
        const nudge = leftClip + 1;
        body.position.x += nudge;
        body.updateCenter();
        playerSprite.x += nudge;
        body.setVelocityY(upwardVy);
        return true;
      }
      if (rightClip > 0 && rightClip <= maxNudge) {
        const nudge = rightClip + 1;
        body.position.x -= nudge;
        body.updateCenter();
        playerSprite.x -= nudge;
        body.setVelocityY(upwardVy);
        return true;
      }
    }
    return false;
  },

  /**
   * Prevents the player from getting trapped inside a Sun/Moon platform when it materializes.
   */
  resolvePlatformOverlap(playerSprite, platforms) {
    const body = playerSprite && playerSprite.body;
    if (!body) return;

    for (const p of platforms) {
      if (!p.body || !p.body.enable) continue;
      const pb = p.body;
      const overlapX = body.right > pb.left + 2 && body.left < pb.right - 2;
      const overlapY = body.bottom > pb.top + 1 && body.top < pb.bottom - 1;
      if (!overlapX || !overlapY) continue;

      const topPenetration = body.bottom - pb.top;
      const bottomPenetration = pb.bottom - body.top;
      if (topPenetration <= bottomPenetration && topPenetration <= 20) {
        body.position.y -= topPenetration;
        body.updateCenter();
        playerSprite.y -= topPenetration;
        if (body.velocity.y > 0) body.setVelocityY(0);
      } else {
        body.position.y += bottomPenetration + 1;
        body.updateCenter();
        playerSprite.y += bottomPenetration + 1;
        if (body.velocity.y < 0) body.setVelocityY(0);
      }
    }
  },

  /**
   * Shared patrol movement used by both moving platforms and patrolling saw traps.
   */
  movePatrolBody(sprite, cfg, stopAtTurnaround = false, speedScale = 1) {
    const tx = cfg.goingToEnd ? cfg.toX : cfg.startX;
    const ty = cfg.goingToEnd ? cfg.toY : cfg.startY;
    const dist = Phaser.Math.Distance.Between(sprite.x, sprite.y, tx, ty);

    if (dist < 4) {
      cfg.goingToEnd = !cfg.goingToEnd;
      if (stopAtTurnaround) {
        sprite.body.setVelocity(0, 0);
        return;
      }
    }

    const nextTx = cfg.goingToEnd ? cfg.toX : cfg.startX;
    const nextTy = cfg.goingToEnd ? cfg.toY : cfg.startY;
    const angle = Phaser.Math.Angle.Between(sprite.x, sprite.y, nextTx, nextTy);
    const effSpeed = cfg.speed * speedScale;
    sprite.body.setVelocity(Math.cos(angle) * effSpeed, Math.sin(angle) * effSpeed);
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

  updateMovingPlatforms(movingPlatforms, { sunActive, moonActive, timeScale = 1, isSignalActive }) {
    movingPlatforms.forEach((mp) => {
      const c = mp._cfg;
      const modeOk =
        c.mode === "always" || (c.mode === "sun" && sunActive) || (c.mode === "moon" && moonActive);
      const linkOk = !c.linkId || isSignalActive(c.linkId);

      if (!modeOk || !linkOk) {
        mp.body.setVelocity(0, 0);
        return;
      }
      this.movePatrolBody(mp, c, true, timeScale);
    });
  },
};
