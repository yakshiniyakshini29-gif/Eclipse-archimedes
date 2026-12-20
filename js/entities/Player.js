/**
 * Player Entity & Controller for Archimedes.
 * Supports 4-direction gravity (down, up, left, right), smooth acceleration/deceleration,
 * responsive turning, variable jump height, coyote time, jump buffering, accurate landing
 * detection, corner correction, gravity transition animation, and all 8 character animations.
 */
import { ANIM_KEYS, GRAVITY_DEFS, PHYSICS_CONFIG, PLAYER_CONFIG, TEXTURE_KEYS } from "../config/constants.js";
import { PhysicsSystem } from "../physics/PhysicsSystem.js";
import { GearPuzzleSystem } from "../puzzles/GearPuzzleSystem.js";
import { LaserPuzzleSystem } from "../puzzles/LaserPuzzleSystem.js";
import { MechanismSystem } from "../puzzles/MechanismSystem.js";
import { AudioEngine } from "../services/audio.js";
import { spawnBurst } from "../utils/fx.js";

function shortestAngleTarget(currentAngle, targetAngle) {
  const diff = Phaser.Math.Angle.WrapDegrees(targetAngle - currentAngle);
  return currentAngle + diff;
}

export class PlayerController {
  constructor(scene, spawn) {
    this.scene = scene;
    this.hearts = PLAYER_CONFIG.MAX_HEARTS;
    this.gravityDir = "down";
    this.invulnTimer = 0;
    this.coyoteTimer = 0;
    this.jumpBufferTimer = 0;
    this.interactTimer = 0;
    this.landTimer = 0;
    this.prevJumpHeld = false;
    this.isJumping = false;
    this.wasOnGround = true;
    this.airborneTime = 0;
    this.maxAirFallSpeed = 0;
    this.prevVAlongG = 0;
    this.isDead = false;
    this.currentAnim = "";
    this.respawnPoint = { x: spawn.x, y: spawn.y, gravityDir: "down" };

    this.sprite = scene.physics.add.sprite(spawn.x, spawn.y, TEXTURE_KEYS.PLAYER, 0).setDepth(10);
    this.sprite.body.setSize(PLAYER_CONFIG.BODY_WIDTH, PLAYER_CONFIG.BODY_HEIGHT);
    this.sprite.body.setOffset(PLAYER_CONFIG.BODY_OFFSET_X, PLAYER_CONFIG.BODY_OFFSET_Y);
    this.sprite.body.setMaxVelocity(PLAYER_CONFIG.MAX_VX, PLAYER_CONFIG.MAX_VY);
    this.sprite.setCollideWorldBounds(false);
    this.sprite._gravityDir = "down";

    this.aura = scene.add.circle(spawn.x, spawn.y, 28, 0xf5c351, 0.14).setDepth(9);

    this.interactHint = scene.add
      .text(0, 0, "USE", {
        fontSize: "12px",
        fontStyle: "bold",
        color: "#ffe58f",
        backgroundColor: "#14182e",
        padding: { x: 6, y: 2 },
      })
      .setOrigin(0.5)
      .setDepth(30)
      .setVisible(false);
  }

  get x() {
    return this.sprite.x;
  }

  get y() {
    return this.sprite.y;
  }

  getGravityDef() {
    return GRAVITY_DEFS[this.gravityDir] || GRAVITY_DEFS.down;
  }

  setRespawnPoint(x, y, gravityDir = "down") {
    this.respawnPoint = { x, y, gravityDir };
  }

  healOne() {
    if (this.hearts < PLAYER_CONFIG.MAX_HEARTS) {
      this.hearts = Math.min(PLAYER_CONFIG.MAX_HEARTS, this.hearts + 1);
    }
  }

  setAuraStyle(color, alpha) {
    this.aura.setFillStyle(color, alpha);
  }

  setGravityDirection(dir, world, animate = true) {
    const def = GRAVITY_DEFS[dir] || GRAVITY_DEFS.down;
    this.gravityDir = def.dir;
    this.isJumping = false;
    this.wasOnGround = false;
    this.airborneTime = 0;
    this.maxAirFallSpeed = 0;
    this.prevVAlongG = 0;
    this.sprite._standingPlatform = null;
    this.sprite._platformStickTimer = 0;

    this.sprite.body.setSize(def.bodyW, def.bodyH);
    this.sprite.body.setOffset(def.offsetX, def.offsetY);
    this.sprite.body.setMaxVelocity(def.maxVx, def.maxVy);

    PhysicsSystem.applyPlayerGravityVector(this.scene, this.sprite, def.dir);
    PhysicsSystem.depenetratePlayer(this.sprite, world);

    if (this._gravAngleTween) {
      this._gravAngleTween.stop();
      this._gravAngleTween = null;
    }
    if (this._gravScaleTween) {
      this._gravScaleTween.stop();
      this._gravScaleTween = null;
    }

    if (animate) {
      const targetAngle = shortestAngleTarget(this.sprite.angle, def.angle);
      this._gravAngleTween = this.scene.tweens.add({
        targets: this.sprite,
        angle: targetAngle,
        duration: PLAYER_CONFIG.GRAVITY_TRANSITION_MS,
        ease: "Cubic.easeOut",
        onComplete: () => {
          if (this.sprite && this.sprite.scene) this.sprite.setAngle(def.angle);
        },
      });
      this.sprite.setScale(1.22, 0.78);
      this._gravScaleTween = this.scene.tweens.add({
        targets: this.sprite,
        scaleX: 1,
        scaleY: 1,
        duration: PLAYER_CONFIG.GRAVITY_TRANSITION_MS,
        ease: "Back.easeOut",
      });
    } else {
      this.sprite.setAngle(def.angle);
      this.sprite.setScale(1, 1);
    }
  }

  _playAnim(key, timeScale = 1) {
    this.sprite.anims.timeScale = timeScale;
    this.sprite.anims.play(key, true);
    this.currentAnim = key;
  }

  _setTangentAndGravityVelocity(vt, vG, def) {
    this.sprite.body.setVelocity(vt * def.tx + vG * def.gx, vt * def.ty + vG * def.gy);
  }

  _applyTangentPhysics(dt, left, right, onGround, def) {
    const accel = onGround ? PLAYER_CONFIG.GROUND_ACCEL : PLAYER_CONFIG.AIR_ACCEL;
    const decel = onGround ? PLAYER_CONFIG.GROUND_DECEL : PLAYER_CONFIG.AIR_DECEL;
    const turnAccel = onGround ? PLAYER_CONFIG.GROUND_TURN_ACCEL : PLAYER_CONFIG.AIR_TURN_ACCEL;

    const vx = this.sprite.body.velocity.x;
    const vy = this.sprite.body.velocity.y;
    let vt = vx * def.tx + vy * def.ty;
    const vG = vx * def.gx + vy * def.gy;

    if (left && !right) {
      const rate = vt > 0 ? turnAccel : accel;
      vt = Math.max(-PLAYER_CONFIG.MOVE_SPEED, vt - rate * dt);
      this.sprite.setFlipX(def.dir === "up" ? false : true);
    } else if (right && !left) {
      const rate = vt < 0 ? turnAccel : accel;
      vt = Math.min(PLAYER_CONFIG.MOVE_SPEED, vt + rate * dt);
      this.sprite.setFlipX(def.dir === "up" ? true : false);
    } else {
      if (Math.abs(vt) <= decel * dt) {
        vt = 0;
      } else {
        vt -= Math.sign(vt) * decel * dt;
      }
    }

    this._setTangentAndGravityVelocity(vt, vG, def);
    return vt;
  }

  _applyJumpPhysics(dt, jumpHeld, onGround, def) {
    if (jumpHeld && !this.prevJumpHeld) {
      this.jumpBufferTimer = PLAYER_CONFIG.JUMP_BUFFER_SEC;
    } else {
      this.jumpBufferTimer = Math.max(0, this.jumpBufferTimer - dt);
    }

    const vx = this.sprite.body.velocity.x;
    const vy = this.sprite.body.velocity.y;
    const vt = vx * def.tx + vy * def.ty;
    let vG = vx * def.gx + vy * def.gy;

    if (this.jumpBufferTimer > 0 && this.coyoteTimer > 0) {
      vG = PLAYER_CONFIG.JUMP_VELOCITY;
      this._setTangentAndGravityVelocity(vt, vG, def);
      this.jumpBufferTimer = 0;
      this.coyoteTimer = 0;
      this.landTimer = 0;
      this.isJumping = true;
      this.sprite._standingPlatform = null;
      this.sprite._platformStickTimer = 0;
      AudioEngine.playJump();
      spawnBurst(this.scene, this.sprite.x + def.gx * 22, this.sprite.y + def.gy * 22, 0xe8e2d0, 5);
    } else if (this.isJumping && vG < 0) {
      if (!jumpHeld && this.prevJumpHeld) {
        vG *= PLAYER_CONFIG.JUMP_CUT_MULTIPLIER;
        this._setTangentAndGravityVelocity(vt, vG, def);
      } else if (!jumpHeld) {
        vG += PHYSICS_CONFIG.GRAVITY_MAGNITUDE * PLAYER_CONFIG.JUMP_RELEASE_GRAVITY_MULT * dt;
        this._setTangentAndGravityVelocity(vt, vG, def);
      }
    } else if (onGround || vG >= 0) {
      this.isJumping = false;
    }

    this.prevJumpHeld = jumpHeld;
  }

  _updateAnimationState(onGround, vt, vG, def) {
    if (this.isDead) {
      this._playAnim(ANIM_KEYS.DEATH, 1);
      return;
    }

    if (this.interactTimer > 0) {
      this._playAnim(ANIM_KEYS.INTERACT, 1);
      return;
    }

    if (!onGround) {
      if (vG < PLAYER_CONFIG.FALL_VY_THRESHOLD) {
        this._playAnim(ANIM_KEYS.JUMP, 1);
      } else {
        this._playAnim(ANIM_KEYS.FALL, 1);
      }
      return;
    }

    if (this.landTimer > 0) {
      this._playAnim(ANIM_KEYS.LAND, 1);
      return;
    }

    const absVt = Math.abs(vt);
    const touchingFront =
      (def.tx !== 0 && ((this.sprite.body.touching.left && vt < 0) || (this.sprite.body.touching.right && vt > 0))) ||
      (def.ty !== 0 && ((this.sprite.body.touching.up && vt * def.ty < 0) || (this.sprite.body.touching.down && vt * def.ty > 0)));

    if (absVt > 15) {
      if (touchingFront || absVt < PLAYER_CONFIG.WALK_TO_RUN_SPEED) {
        const walkScale = Math.max(0.8, Math.min(1.15, absVt / PLAYER_CONFIG.WALK_TO_RUN_SPEED));
        this._playAnim(ANIM_KEYS.WALK, walkScale);
      } else {
        const runScale = Math.max(0.85, Math.min(1.1, absVt / PLAYER_CONFIG.MOVE_SPEED));
        this._playAnim(ANIM_KEYS.RUN, runScale);
      }
      return;
    }

    this._playAnim(ANIM_KEYS.IDLE, 1);
  }

  update(dt, inputState, worldWidth, worldHeight, world, onFallDamage) {
    if (this.isDead) {
      this.aura.setPosition(this.sprite.x, this.sprite.y);
      return;
    }

    if (this.sprite._dropThroughTimer > 0) {
      this.sprite._dropThroughTimer = Math.max(0, this.sprite._dropThroughTimer - dt);
    }

    const def = this.getGravityDef();

    // 4-direction head-bonk corner correction
    if (world && this.prevVAlongG < -60) {
      PhysicsSystem.tryHeadCornerCorrection(this.sprite, world, this.prevVAlongG, def.dir);
    }

    // Stabilize contact on moving platforms along active gravity face
    const ridingMoving = PhysicsSystem.stabilizeMovingPlatformRider(this.sprite, dt, def.dir);
    const rawOnGround = PhysicsSystem.isTouchingFace(this.sprite.body, def.dir) || ridingMoving;
    const preVG = this.sprite.body.velocity.x * def.gx + this.sprite.body.velocity.y * def.gy;
    const onGround = rawOnGround && preVG >= -15;

    // Accurate landing detection regardless of gravity direction
    if (!onGround) {
      this.airborneTime += dt;
      this.maxAirFallSpeed = Math.max(this.maxAirFallSpeed, preVG);
    } else {
      if (
        !this.wasOnGround &&
        (this.airborneTime >= PLAYER_CONFIG.MIN_AIRBORNE_LAND_SEC ||
          this.maxAirFallSpeed >= PLAYER_CONFIG.LANDING_MIN_FALL_VY)
      ) {
        this.landTimer = PLAYER_CONFIG.LANDING_ANIM_SEC;
        spawnBurst(this.scene, this.sprite.x + def.gx * 22, this.sprite.y + def.gy * 22, 0xd8d0bc, 4);
      }
      this.airborneTime = 0;
      this.maxAirFallSpeed = 0;
    }

    const { left, right, jump, down } = inputState;
    const vt = this._applyTangentPhysics(dt, left, right, onGround, def);

    if (
      down &&
      jump &&
      !this.prevJumpHeld &&
      onGround &&
      this.sprite._standingPlatform &&
      this.sprite._standingPlatform._isOneWay
    ) {
      this.sprite._dropThroughTimer = 0.24;
      this.sprite._standingPlatform = null;
      this.sprite._platformStickTimer = 0;
      this.prevJumpHeld = true;
    } else {
      this.coyoteTimer = onGround ? PLAYER_CONFIG.COYOTE_TIME_SEC : Math.max(0, this.coyoteTimer - dt);
      this._applyJumpPhysics(dt, jump, onGround, def);
    }

    if (this.invulnTimer > 0) {
      this.invulnTimer = Math.max(0, this.invulnTimer - dt);
      this.sprite.setAlpha(Math.floor(this.invulnTimer * 16) % 2 === 0 ? 0.45 : 1);
    } else {
      this.sprite.setAlpha(1);
    }

    if (this.interactTimer > 0) this.interactTimer = Math.max(0, this.interactTimer - dt);
    if (this.landTimer > 0) this.landTimer = Math.max(0, this.landTimer - dt);

    const postVG = this.sprite.body.velocity.x * def.gx + this.sprite.body.velocity.y * def.gy;
    const effectiveOnGround = onGround && postVG >= -15;
    this._updateAnimationState(effectiveOnGround, vt, postVG, def);

    this.wasOnGround = effectiveOnGround;
    this.prevVAlongG = postVG;

    this.aura.setPosition(this.sprite.x, this.sprite.y);

    // Out-of-bounds safety check in all 4 directions
    const outBottom = this.sprite.y > worldHeight + PHYSICS_CONFIG.ABYSS_OFFSET;
    const outTop = this.sprite.y < -80;
    const outSides = this.sprite.x < -60 || this.sprite.x > worldWidth + 60;
    if (outBottom || outTop || outSides) {
      onFallDamage();
    }
  }

  playDeath(fromFall = false, worldHeight = 720) {
    this.isDead = true;
    this.interactTimer = 0;
    this.landTimer = 0;
    this.interactHint.setVisible(false);
    this.sprite.setAlpha(1);
    this.sprite.body.setVelocity(0, 0);
    this.sprite.body.setAllowGravity(false);
    if (fromFall) {
      this.sprite.y = Phaser.Math.Clamp(this.sprite.y, 24, worldHeight - 24);
    }
    this.aura.setPosition(this.sprite.x, this.sprite.y);
    this.aura.setAlpha(0.06);
    this._playAnim(ANIM_KEYS.DEATH, 1);
    spawnBurst(this.scene, this.sprite.x, this.sprite.y, 0xff6b7a, 14);
  }

  takeDamage(fromFall, world) {
    if (this.isDead || this.invulnTimer > 0) return { damaged: false, defeated: false };

    this.hearts -= 1;
    AudioEngine.playHurt();
    this.scene.cameras.main.shake(180, 0.009);
    this.scene.cameras.main.flash(180, 255, 70, 90, false);

    if (this.hearts <= 0) {
      this.hearts = 0;
      return { damaged: true, defeated: true };
    }

    this.invulnTimer = PLAYER_CONFIG.INVULN_DURATION_SEC;
    if (fromFall) {
      this.sprite.setPosition(this.respawnPoint.x, this.respawnPoint.y);
      this.sprite.body.setVelocity(0, 0);
      this.setGravityDirection(this.respawnPoint.gravityDir || "down", world, false);
    } else {
      const def = this.getGravityDef();
      const knock = PLAYER_CONFIG.HURT_KNOCKUP_VY;
      this.sprite.body.setVelocity(def.gx * knock, def.gy * knock);
      this.isJumping = false;
      this.wasOnGround = false;
      this.sprite._standingPlatform = null;
    }
    return { damaged: true, defeated: false };
  }

  tryInteract(
    levers,
    altars,
    gravitySwitches,
    gearPuzzles,
    energySwitches,
    { sunActive, moonActive, eclipseActive, signalStates, laserSystem, onToast, onTriggerGravitySwitch }
  ) {
    if (this.isDead) return false;
    this.interactTimer = PLAYER_CONFIG.INTERACT_ANIM_SEC;
    this._playAnim(ANIM_KEYS.INTERACT, 1);

    for (const lv of levers) {
      if (Phaser.Math.Distance.Between(this.sprite.x, this.sprite.y, lv.x, lv.y) < PLAYER_CONFIG.LEVER_INTERACT_RANGE) {
        lv._active = !lv._active;
        signalStates[lv._id] = lv._active;
        lv.setTexture(lv._active ? TEXTURE_KEYS.LEVER_ON : TEXTURE_KEYS.LEVER_OFF);
        AudioEngine.playLeverToggle(lv._active);
        spawnBurst(this.scene, lv.x, lv.y - 10, lv._active ? 0x6dffb8 : 0xff7b89, 12);
        return true;
      }
    }

    if (
      MechanismSystem.tryInteractEnergySwitches(this.scene, energySwitches, this.sprite.x, this.sprite.y, signalStates, {
        sunActive,
        moonActive,
        eclipseActive,
        onToast,
      })
    ) {
      return true;
    }

    if (GearPuzzleSystem.tryInteractNearest(this.scene, gearPuzzles, this.sprite.x, this.sprite.y, signalStates, onToast)) {
      return true;
    }

    if (LaserPuzzleSystem.tryInteractNearest(this.scene, laserSystem, this.sprite.x, this.sprite.y, signalStates)) {
      return true;
    }

    for (const sw of gravitySwitches || []) {
      if (Phaser.Math.Distance.Between(this.sprite.x, this.sprite.y, sw.x, sw.y) < PLAYER_CONFIG.GRAVITY_SWITCH_RANGE) {
        if (onTriggerGravitySwitch) onTriggerGravitySwitch(sw, true);
        return true;
      }
    }

    for (const al of altars) {
      if (Phaser.Math.Distance.Between(this.sprite.x, this.sprite.y, al.x, al.y) < PLAYER_CONFIG.ALTAR_INTERACT_RANGE) {
        if (al._active) return false;
        if (eclipseActive) {
          al._active = true;
          signalStates[al._id] = true;
          al.setTint(0xffe58f);
          AudioEngine.playPuzzleSolved();
          spawnBurst(this.scene, al.x, al.y - 16, 0xffe58f, 22);
          onToast("Eclipse Seal Awakened!", 2200);
        } else {
          AudioEngine.playClick();
          onToast("Requires ECLIPSE MODE to awaken this Altar!", 2200);
        }
        return true;
      }
    }

    return false;
  }

  updateInteractHint(levers, altars, gravitySwitches, gearPuzzles, energySwitches, modeCtx, laserSystem = null) {
    if (this.isDead) {
      this.interactHint.setVisible(false);
      return;
    }

    let near = null;
    for (const lv of levers) {
      if (Phaser.Math.Distance.Between(this.sprite.x, this.sprite.y, lv.x, lv.y) < PLAYER_CONFIG.LEVER_INTERACT_RANGE) {
        near = { x: lv.x, y: lv.y - 34, label: lv._active ? "RESET LEVER" : "PULL LEVER" };
        break;
      }
    }

    if (!near) {
      near = MechanismSystem.getHintForEnergySwitch(energySwitches, this.sprite.x, this.sprite.y, modeCtx);
    }

    if (!near) {
      near = GearPuzzleSystem.getHintForNearest(gearPuzzles, this.sprite.x, this.sprite.y);
    }

    if (!near && laserSystem) {
      near = LaserPuzzleSystem.getHintForNearest(laserSystem, this.sprite.x, this.sprite.y);
    }

    if (!near) {
      for (const sw of gravitySwitches || []) {
        if (Phaser.Math.Distance.Between(this.sprite.x, this.sprite.y, sw.x, sw.y) < PLAYER_CONFIG.GRAVITY_SWITCH_RANGE) {
          const targetLabel = sw._dir === "cycle" ? "CYCLE GRAVITY" : `GRAVITY ${sw._dir.toUpperCase()}`;
          near = { x: sw.x, y: sw.y - 34, label: targetLabel };
          break;
        }
      }
    }

    if (!near) {
      for (const al of altars) {
        if (
          !al._active &&
          Phaser.Math.Distance.Between(this.sprite.x, this.sprite.y, al.x, al.y) < PLAYER_CONFIG.ALTAR_INTERACT_RANGE
        ) {
          near = {
            x: al.x,
            y: al.y - 44,
            label: modeCtx.eclipseActive ? "AWAKEN ALTAR" : "NEED ECLIPSE",
          };
          break;
        }
      }
    }

    if (near) {
      this.interactHint.setText(near.label).setPosition(near.x, near.y).setVisible(true);
    } else {
      this.interactHint.setVisible(false);
    }
  }
}
