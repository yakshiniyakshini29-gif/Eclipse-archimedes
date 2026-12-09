/**
 * Player Entity & Controller for Archimedes.
 * Encapsulates physics-matched movement, coyote/buffer jumping, all 8 animations,
 * aura, invulnerability, death sequence, and interactions.
 */
import { ANIM_KEYS, PHYSICS_CONFIG, PLAYER_CONFIG, TEXTURE_KEYS } from "../config/constants.js";
import { AudioEngine } from "../services/audio.js";
import { spawnBurst } from "../utils/fx.js";

export class PlayerController {
  constructor(scene, spawn) {
    this.scene = scene;
    this.hearts = PLAYER_CONFIG.MAX_HEARTS;
    this.invulnTimer = 0;
    this.coyoteTimer = 0;
    this.jumpBufferTimer = 0;
    this.interactTimer = 0;
    this.landTimer = 0;
    this.prevJumpHeld = false;
    this.wasOnGround = true;
    this.prevVy = 0;
    this.isDead = false;
    this.currentAnim = "";
    this.respawnPoint = { x: spawn.x, y: spawn.y };

    this.sprite = scene.physics.add.sprite(spawn.x, spawn.y, TEXTURE_KEYS.PLAYER, 0).setDepth(10);
    this.sprite.body.setSize(PLAYER_CONFIG.BODY_WIDTH, PLAYER_CONFIG.BODY_HEIGHT);
    this.sprite.body.setOffset(PLAYER_CONFIG.BODY_OFFSET_X, PLAYER_CONFIG.BODY_OFFSET_Y);
    this.sprite.body.setMaxVelocity(PLAYER_CONFIG.MAX_VX, PLAYER_CONFIG.MAX_VY);
    this.sprite.setCollideWorldBounds(false);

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

  setRespawnPoint(x, y) {
    this.respawnPoint = { x, y };
  }

  healOne() {
    if (this.hearts < PLAYER_CONFIG.MAX_HEARTS) {
      this.hearts = Math.min(PLAYER_CONFIG.MAX_HEARTS, this.hearts + 1);
    }
  }

  setAuraStyle(color, alpha) {
    this.aura.setFillStyle(color, alpha);
  }

  _playAnim(key, timeScale = 1) {
    this.sprite.anims.timeScale = timeScale;
    this.sprite.anims.play(key, true);
    this.currentAnim = key;
  }

  _applyHorizontalPhysics(dt, left, right, onGround) {
    const accel = onGround ? PLAYER_CONFIG.GROUND_ACCEL : PLAYER_CONFIG.AIR_ACCEL;
    const decel = onGround ? PLAYER_CONFIG.GROUND_DECEL : PLAYER_CONFIG.AIR_DECEL;
    let vx = this.sprite.body.velocity.x;

    if (left && !right) {
      const rate = vx > 0 ? Math.max(accel, decel) : accel;
      vx = Math.max(-PLAYER_CONFIG.MOVE_SPEED, vx - rate * dt);
      this.sprite.setFlipX(true);
    } else if (right && !left) {
      const rate = vx < 0 ? Math.max(accel, decel) : accel;
      vx = Math.min(PLAYER_CONFIG.MOVE_SPEED, vx + rate * dt);
      this.sprite.setFlipX(false);
    } else {
      if (Math.abs(vx) <= decel * dt) {
        vx = 0;
      } else {
        vx -= Math.sign(vx) * decel * dt;
      }
    }

    this.sprite.body.setVelocityX(vx);
    return vx;
  }

  _updateAnimationState(onGround, vx, vy) {
    if (this.isDead) {
      this._playAnim(ANIM_KEYS.DEATH, 1);
      return;
    }

    if (this.interactTimer > 0) {
      this._playAnim(ANIM_KEYS.INTERACT, 1);
      return;
    }

    if (!onGround) {
      if (vy < PLAYER_CONFIG.FALL_VY_THRESHOLD) {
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

    const absVx = Math.abs(vx);
    const pushingAgainstBlock =
      (this.sprite.body.touching.left && vx < 0) || (this.sprite.body.touching.right && vx > 0);

    if (absVx > 15) {
      if (pushingAgainstBlock || absVx < PLAYER_CONFIG.WALK_TO_RUN_SPEED) {
        const walkScale = Math.max(0.8, Math.min(1.15, absVx / PLAYER_CONFIG.WALK_TO_RUN_SPEED));
        this._playAnim(ANIM_KEYS.WALK, walkScale);
      } else {
        const runScale = Math.max(0.85, Math.min(1.1, absVx / PLAYER_CONFIG.MOVE_SPEED));
        this._playAnim(ANIM_KEYS.RUN, runScale);
      }
      return;
    }

    this._playAnim(ANIM_KEYS.IDLE, 1);
  }

  update(dt, inputState, worldHeight, onFallDamage) {
    if (this.isDead) {
      this.aura.setPosition(this.sprite.x, this.sprite.y);
      return;
    }

    const { left, right, jump } = inputState;
    const onGround = this.sprite.body.blocked.down || this.sprite.body.touching.down;

    // Detect landing transition from air to ground
    if (!this.wasOnGround && onGround && this.prevVy >= PLAYER_CONFIG.LANDING_MIN_FALL_VY) {
      this.landTimer = PLAYER_CONFIG.LANDING_ANIM_SEC;
      spawnBurst(this.scene, this.sprite.x, this.sprite.y + 22, 0xd8d0bc, 4);
    }

    const vx = this._applyHorizontalPhysics(dt, left, right, onGround);

    this.coyoteTimer = onGround ? PLAYER_CONFIG.COYOTE_TIME_SEC : Math.max(0, this.coyoteTimer - dt);

    if (jump && !this.prevJumpHeld) {
      this.jumpBufferTimer = PLAYER_CONFIG.JUMP_BUFFER_SEC;
    } else {
      this.jumpBufferTimer = Math.max(0, this.jumpBufferTimer - dt);
    }
    this.prevJumpHeld = jump;

    if (this.jumpBufferTimer > 0 && this.coyoteTimer > 0) {
      this.sprite.body.setVelocityY(PLAYER_CONFIG.JUMP_VELOCITY);
      this.jumpBufferTimer = 0;
      this.coyoteTimer = 0;
      this.landTimer = 0;
      AudioEngine.playJump();
      spawnBurst(this.scene, this.sprite.x, this.sprite.y + 22, 0xe8e2d0, 5);
    }

    if (this.invulnTimer > 0) {
      this.invulnTimer = Math.max(0, this.invulnTimer - dt);
      this.sprite.setAlpha(Math.floor(this.invulnTimer * 16) % 2 === 0 ? 0.45 : 1);
    } else {
      this.sprite.setAlpha(1);
    }

    if (this.interactTimer > 0) this.interactTimer = Math.max(0, this.interactTimer - dt);
    if (this.landTimer > 0) this.landTimer = Math.max(0, this.landTimer - dt);

    const vy = this.sprite.body.velocity.y;
    const effectiveOnGround = onGround && vy >= -10;
    this._updateAnimationState(effectiveOnGround, vx, vy);

    this.wasOnGround = effectiveOnGround;
    this.prevVy = vy;

    this.aura.setPosition(this.sprite.x, this.sprite.y);

    if (this.sprite.y > worldHeight + PHYSICS_CONFIG.ABYSS_OFFSET) {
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
      this.sprite.y = Math.min(this.sprite.y, worldHeight - 24);
    }
    this.aura.setPosition(this.sprite.x, this.sprite.y);
    this.aura.setAlpha(0.06);
    this._playAnim(ANIM_KEYS.DEATH, 1);
    spawnBurst(this.scene, this.sprite.x, this.sprite.y, 0xff6b7a, 14);
  }

  takeDamage(fromFall) {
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
      this.wasOnGround = false;
      this.prevVy = 0;
    } else {
      this.sprite.body.setVelocityY(PLAYER_CONFIG.HURT_KNOCKUP_VY);
      this.wasOnGround = false;
    }
    return { damaged: true, defeated: false };
  }

  tryInteract(levers, altars, { eclipseActive, signalStates, onToast }) {
    if (this.isDead) return false;
    this.interactTimer = PLAYER_CONFIG.INTERACT_ANIM_SEC;
    this._playAnim(ANIM_KEYS.INTERACT, 1);

    for (const lv of levers) {
      if (Phaser.Math.Distance.Between(this.sprite.x, this.sprite.y, lv.x, lv.y) < PLAYER_CONFIG.LEVER_INTERACT_RANGE) {
        lv._active = !lv._active;
        signalStates[lv._id] = lv._active;
        lv.setTexture(lv._active ? TEXTURE_KEYS.LEVER_ON : TEXTURE_KEYS.LEVER_OFF);
        AudioEngine.playDoor();
        spawnBurst(this.scene, lv.x, lv.y - 10, 0x6dffb8, 10);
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

  updateInteractHint(levers, altars, eclipseActive) {
    if (this.isDead) {
      this.interactHint.setVisible(false);
      return;
    }

    let near = null;
    for (const lv of levers) {
      if (Phaser.Math.Distance.Between(this.sprite.x, this.sprite.y, lv.x, lv.y) < PLAYER_CONFIG.LEVER_INTERACT_RANGE) {
        near = { x: lv.x, y: lv.y - 34, label: "PULL LEVER" };
        break;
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
            label: eclipseActive ? "AWAKEN ALTAR" : "NEED ECLIPSE",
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
