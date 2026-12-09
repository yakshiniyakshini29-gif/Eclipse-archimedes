/**
 * Player Entity & Controller for Archimedes.
 * Encapsulates movement, coyote/buffer jumping, animations, aura, invulnerability, and interactions.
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
    this.prevJumpHeld = false;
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

  update(dt, inputState, worldHeight, onFallDamage) {
    const { left, right, jump } = inputState;

    if (left && !right) {
      this.sprite.body.setVelocityX(-PLAYER_CONFIG.MOVE_SPEED);
      this.sprite.setFlipX(true);
    } else if (right && !left) {
      this.sprite.body.setVelocityX(PLAYER_CONFIG.MOVE_SPEED);
      this.sprite.setFlipX(false);
    } else {
      this.sprite.body.setVelocityX(0);
    }

    const onGround = this.sprite.body.blocked.down || this.sprite.body.touching.down;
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
      AudioEngine.playJump();
      spawnBurst(this.scene, this.sprite.x, this.sprite.y + 22, 0xe8e2d0, 5);
    }

    if (this.invulnTimer > 0) {
      this.invulnTimer = Math.max(0, this.invulnTimer - dt);
      this.sprite.setAlpha(Math.floor(this.invulnTimer * 16) % 2 === 0 ? 0.45 : 1);
    } else {
      this.sprite.setAlpha(1);
    }

    if (this.interactTimer > 0) {
      this.interactTimer -= dt;
      this.sprite.anims.play(ANIM_KEYS.INTERACT, true);
    } else if (!onGround) {
      this.sprite.anims.play(ANIM_KEYS.JUMP, true);
    } else if (Math.abs(this.sprite.body.velocity.x) > 15) {
      this.sprite.anims.play(ANIM_KEYS.RUN, true);
    } else {
      this.sprite.anims.play(ANIM_KEYS.IDLE, true);
    }

    this.aura.setPosition(this.sprite.x, this.sprite.y);

    if (this.sprite.y > worldHeight + PHYSICS_CONFIG.ABYSS_OFFSET) {
      onFallDamage();
    }
  }

  takeDamage(fromFall) {
    if (this.invulnTimer > 0) return { damaged: false, defeated: false };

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
    } else {
      this.sprite.body.setVelocityY(PLAYER_CONFIG.HURT_KNOCKUP_VY);
    }
    return { damaged: true, defeated: false };
  }

  tryInteract(levers, altars, { eclipseActive, signalStates, onToast }) {
    this.interactTimer = PLAYER_CONFIG.INTERACT_ANIM_SEC;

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
