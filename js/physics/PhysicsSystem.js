/**
 * Physics & Kinematics System for Eclipse Archimedes.
 * Handles world configuration, 4-direction gravity application, collision depenetration,
 * 4-direction corner correction, moving platform rider stability, patrol kinematics, and switches.
 */
import { GRAVITY_DEFS, PHYSICS_CONFIG, PLAYER_CONFIG } from "../config/constants.js";
import { AudioEngine } from "../services/audio.js";
import { spawnBurst } from "../utils/fx.js";

function oppositeDir(dir) {
  if (dir === "up") return "down";
  if (dir === "left") return "right";
  if (dir === "right") return "left";
  return "up";
}

function getCollectEnabledObstacles(world) {
  const obstacles = [];
  if (!world) return obstacles;
  world.solidsGroup.children.iterate((s) => s && s.body && s.body.enable && obstacles.push(s.body));
  world.sunPlatforms.forEach((p) => p.body && p.body.enable && obstacles.push(p.body));
  world.moonPlatforms.forEach((p) => p.body && p.body.enable && obstacles.push(p.body));
  world.doors.forEach((d) => d.body && d.body.enable && obstacles.push(d.body));
  world.fallingBlocks.forEach((fb) => fb.body && fb.body.enable && obstacles.push(fb.body));
  return obstacles;
}

function carryRiderOnPlatform(rider, plat) {
  if (!rider.body || !plat.body) return;
  const dir = rider._gravityDir || "down";

  if (dir === "down" && rider.body.touching.down && plat.body.touching.up) {
    rider._standingPlatform = plat;
    rider._platformStickTimer = 0.08;
    const dx = plat.body.deltaX();
    if (dx !== 0) {
      rider.body.position.x += dx;
      rider.body.updateCenter();
      rider.x += dx;
    }
    if (plat.body.velocity.y > 0 && rider.body.velocity.y >= 0) {
      rider.body.velocity.y = Math.max(rider.body.velocity.y, plat.body.velocity.y);
    }
  } else if (dir === "up" && rider.body.touching.up && plat.body.touching.down) {
    rider._standingPlatform = plat;
    rider._platformStickTimer = 0.08;
    const dx = plat.body.deltaX();
    if (dx !== 0) {
      rider.body.position.x += dx;
      rider.body.updateCenter();
      rider.x += dx;
    }
    if (plat.body.velocity.y < 0 && rider.body.velocity.y <= 0) {
      rider.body.velocity.y = Math.min(rider.body.velocity.y, plat.body.velocity.y);
    }
  } else if (dir === "left" && rider.body.touching.left && plat.body.touching.right) {
    rider._standingPlatform = plat;
    rider._platformStickTimer = 0.08;
    const dy = plat.body.deltaY();
    if (dy !== 0) {
      rider.body.position.y += dy;
      rider.body.updateCenter();
      rider.y += dy;
    }
  } else if (dir === "right" && rider.body.touching.right && plat.body.touching.left) {
    rider._standingPlatform = plat;
    rider._platformStickTimer = 0.08;
    const dy = plat.body.deltaY();
    if (dy !== 0) {
      rider.body.position.y += dy;
      rider.body.updateCenter();
      rider.y += dy;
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
    scene.physics.world.gravity.set(0, PHYSICS_CONFIG.GRAVITY_Y);
    scene.physics.world.TILE_BIAS = PHYSICS_CONFIG.TILE_BIAS;
  },

  applyPlayerGravityVector(scene, playerSprite, dir) {
    const def = GRAVITY_DEFS[dir] || GRAVITY_DEFS.down;
    const worldGx = scene.physics.world.gravity.x;
    const worldGy = scene.physics.world.gravity.y;
    const mag = PHYSICS_CONFIG.GRAVITY_MAGNITUDE;
    playerSprite.body.setGravity(def.gx * mag - worldGx, def.gy * mag - worldGy);
    playerSprite._gravityDir = def.dir;
  },

  isTouchingFace(body, face) {
    if (!body) return false;
    return !!(body.blocked[face] || body.touching[face]);
  },

  /**
   * Resolves any body overlap created when rotating the player's hitbox between vertical and horizontal gravity.
   */
  depenetratePlayer(playerSprite, world) {
    const body = playerSprite && playerSprite.body;
    if (!body || !world) return;

    const obstacles = getCollectEnabledObstacles(world);
    for (let pass = 0; pass < 2; pass++) {
      for (const ob of obstacles) {
        const overlapX = Math.min(body.right, ob.right) - Math.max(body.left, ob.left);
        const overlapY = Math.min(body.bottom, ob.bottom) - Math.max(body.top, ob.top);
        if (overlapX <= 0.5 || overlapY <= 0.5) continue;
        if (overlapX > 36 && overlapY > 36) continue;

        if (overlapX < overlapY) {
          const pushX = body.center.x < ob.center.x ? -overlapX : overlapX;
          body.position.x += pushX;
          body.updateCenter();
          playerSprite.x += pushX;
          if ((pushX < 0 && body.velocity.x > 0) || (pushX > 0 && body.velocity.x < 0)) {
            body.setVelocityX(0);
          }
        } else {
          const pushY = body.center.y < ob.center.y ? -overlapY : overlapY;
          body.position.y += pushY;
          body.updateCenter();
          playerSprite.y += pushY;
          if ((pushY < 0 && body.velocity.y > 0) || (pushY > 0 && body.velocity.y < 0)) {
            body.setVelocityY(0);
          }
        }
      }
    }
  },

  bindWorldColliders(scene, target, world, onDoorBump = null) {
    scene.physics.add.collider(target, world.solidsGroup);
    world.sunPlatforms.forEach((p) => scene.physics.add.collider(target, p));
    world.moonPlatforms.forEach((p) => scene.physics.add.collider(target, p));
    world.movingPlatforms.forEach((p) => {
      scene.physics.add.collider(target, p, carryRiderOnPlatform);
    });
    world.doors.forEach((d) => {
      scene.physics.add.collider(target, d, onDoorBump ? () => onDoorBump(d) : null);
    });
  },

  setupAllCollisions(scene, playerSprite, world, callbacks) {
    this.bindWorldColliders(scene, playerSprite, world, (door) => {
      if (callbacks.onTouchLockedDoor) callbacks.onTouchLockedDoor(door);
    });

    // Falling blocks trigger when stepped on along the current gravity direction
    world.fallingBlocks.forEach((fb) => {
      scene.physics.add.collider(playerSprite, fb, () => {
        const dir = playerSprite._gravityDir || "down";
        const opp = oppositeDir(dir);
        if (fb._state === "idle" && playerSprite.body.touching[dir] && fb.body.touching[opp]) {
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

    // Hazards (floor/ceiling spikes, moving spikes, timed spikes, saws)
    scene.physics.add.overlap(playerSprite, world.spikesGroup, () => callbacks.onHazardHit(true));
    (world.movingSpikes || []).forEach((ms) => {
      scene.physics.add.overlap(playerSprite, ms, () => callbacks.onHazardHit(true));
    });
    (world.timedSpikes || []).forEach((ts) => {
      scene.physics.add.overlap(playerSprite, ts, () => {
        if (ts._state === "extended") callbacks.onHazardHit(true);
      });
    });
    world.saws.forEach((saw) => {
      scene.physics.add.overlap(playerSprite, saw, () => {
        if (callbacks.onBladeHit) callbacks.onBladeHit(saw);
        else callbacks.onHazardHit(false);
      });
    });

    // Gravity switch objects
    (world.gravitySwitches || []).forEach((sw) => {
      scene.physics.add.overlap(playerSprite, sw, () => {
        if (callbacks.onGravitySwitch) callbacks.onGravitySwitch(sw);
      });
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
   * Keeps rider snapped to a moving platform in any of the 4 gravity orientations.
   */
  stabilizeMovingPlatformRider(sprite, dt, gravDir = "down") {
    if (!sprite || !sprite.body) return false;
    const plat = sprite._standingPlatform;
    if (!plat || !plat.body || !plat.body.enable) {
      sprite._standingPlatform = null;
      sprite._platformStickTimer = 0;
      return false;
    }

    const def = GRAVITY_DEFS[gravDir] || GRAVITY_DEFS.down;
    const opp = oppositeDir(gravDir);
    const vAlongG = sprite.body.velocity.x * def.gx + sprite.body.velocity.y * def.gy;

    const tangentOverlap =
      gravDir === "down" || gravDir === "up"
        ? sprite.body.right > plat.body.left + 2 && sprite.body.left < plat.body.right - 2
        : sprite.body.bottom > plat.body.top + 2 && sprite.body.top < plat.body.bottom - 2;

    if (!tangentOverlap || vAlongG < -20) {
      sprite._standingPlatform = null;
      sprite._platformStickTimer = 0;
      return false;
    }

    if (sprite.body.touching[gravDir] && plat.body.touching[opp]) {
      sprite._platformStickTimer = 0.08;
      return true;
    }

    if (sprite._platformStickTimer > 0) {
      sprite._platformStickTimer = Math.max(0, sprite._platformStickTimer - dt);
      let gap = 999;
      if (gravDir === "down") gap = plat.body.top - sprite.body.bottom;
      else if (gravDir === "up") gap = sprite.body.top - plat.body.bottom;
      else if (gravDir === "left") gap = sprite.body.left - plat.body.right;
      else if (gravDir === "right") gap = plat.body.left - sprite.body.right;

      if (gap >= -2 && gap <= 8 && vAlongG >= 0) {
        if (def.gx !== 0) {
          const shift = def.gx * gap;
          sprite.body.position.x += shift;
          sprite.body.updateCenter();
          sprite.x += shift;
          sprite.body.velocity.x = Math.max(0, plat.body.velocity.x * def.gx) * def.gx;
        } else {
          const shift = def.gy * gap;
          sprite.body.position.y += shift;
          sprite.body.updateCenter();
          sprite.y += shift;
          sprite.body.velocity.y = Math.max(0, plat.body.velocity.y * def.gy) * def.gy;
        }
        return true;
      }
    }

    sprite._standingPlatform = null;
    return false;
  },

  /**
   * 4-direction head-bonk corner correction: nudges around small ledge clips along the tangent axis
   * when jumping against the active gravity vector.
   */
  tryHeadCornerCorrection(playerSprite, world, prevVAlongG, gravDir = "down") {
    const body = playerSprite.body;
    const ceilFace = oppositeDir(gravDir);
    if (!body || !this.isTouchingFace(body, ceilFace) || prevVAlongG >= -60) return false;

    const obstacles = getCollectEnabledObstacles(world);
    const maxNudge = PLAYER_CONFIG.CORNER_CORRECTION_PX;

    if (gravDir === "down" || gravDir === "up") {
      const targetY = gravDir === "down" ? body.top : body.bottom;
      for (const ob of obstacles) {
        const obEdge = gravDir === "down" ? ob.bottom : ob.top;
        if (Math.abs(targetY - obEdge) > 6) continue;
        const leftClip = ob.right - body.left;
        const rightClip = body.right - ob.left;
        if (leftClip > 0 && leftClip <= maxNudge) {
          const nudge = leftClip + 1;
          body.position.x += nudge;
          body.updateCenter();
          playerSprite.x += nudge;
          body.setVelocityY(prevVAlongG * GRAVITY_DEFS[gravDir].gy);
          return true;
        }
        if (rightClip > 0 && rightClip <= maxNudge) {
          const nudge = rightClip + 1;
          body.position.x -= nudge;
          body.updateCenter();
          playerSprite.x -= nudge;
          body.setVelocityY(prevVAlongG * GRAVITY_DEFS[gravDir].gy);
          return true;
        }
      }
    } else {
      const targetX = gravDir === "left" ? body.right : body.left;
      for (const ob of obstacles) {
        const obEdge = gravDir === "left" ? ob.left : ob.right;
        if (Math.abs(targetX - obEdge) > 6) continue;
        const topClip = ob.bottom - body.top;
        const botClip = body.bottom - ob.top;
        if (topClip > 0 && topClip <= maxNudge) {
          const nudge = topClip + 1;
          body.position.y += nudge;
          body.updateCenter();
          playerSprite.y += nudge;
          body.setVelocityX(prevVAlongG * GRAVITY_DEFS[gravDir].gx);
          return true;
        }
        if (botClip > 0 && botClip <= maxNudge) {
          const nudge = botClip + 1;
          body.position.y -= nudge;
          body.updateCenter();
          playerSprite.y -= nudge;
          body.setVelocityX(prevVAlongG * GRAVITY_DEFS[gravDir].gx);
          return true;
        }
      }
    }
    return false;
  },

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

  evaluatePressurePlates(scene, plates, dynamicBodies, signalStates) {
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
        if (pl._glow) {
          pl._glow.setFillStyle(pressed ? 0x7ae9ff : 0xf5c351, pressed ? 0.35 : 0.08);
        }
        AudioEngine.playPressurePlate(pressed);
        if (pressed && scene) {
          spawnBurst(scene, pl.x, pl.y, 0x7ae9ff, 7);
        }
      }
    });
  },

  updateDoors(scene, doors, { sunActive, eclipseActive, timeScale = 1, isSignalActive }) {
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
          duration: Math.round(320 / Math.max(0.25, timeScale)),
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
