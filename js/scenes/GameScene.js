/**
 * Core Playable Phaser 3 Gameplay Scene for Eclipse Archimedes.
 * Orchestrates level state, Sun/Moon/Eclipse mode transitions, Player, Physics, Hazards, and HUD sync.
 */
import { AssetLoader } from "../assets/AssetLoader.js";
import {
  ANIM_KEYS,
  CRYSTALS_PER_LEVEL,
  ECLIPSE_CONFIG,
  PLAYER_CONFIG,
  SCENE_KEYS,
  TEXTURE_KEYS,
  TOTAL_LEVELS,
} from "../config/constants.js";
import { EnemyHazards } from "../entities/Enemies.js";
import { PlayerController } from "../entities/Player.js";
import { LevelBuilder } from "../levels/LevelBuilder.js";
import { LevelManager } from "../levels/LevelManager.js";
import { PhysicsSystem } from "../physics/PhysicsSystem.js";
import { AudioEngine } from "../services/audio.js";
import { GameStorage } from "../services/storage.js";
import { InputManager } from "../ui/InputManager.js";
import { GameUI } from "../ui/UIController.js";
import { reportError } from "../utils/errors.js";
import { spawnBurst } from "../utils/fx.js";

export class GameScene extends Phaser.Scene {
  constructor() {
    super({ key: SCENE_KEYS.GAME });
  }

  init(data) {
    this.levelId = (data && data.levelId) || 1;
    try {
      this.levelData = LevelManager.getLevel(this.levelId);
      this.levelId = this.levelData.id;
    } catch (err) {
      reportError("GameScene.init", err, "Failed to load level data.", { fatal: true });
      this.levelData = null;
    }
  }

  create() {
    if (!this.levelData) return;

    try {
      AssetLoader.ensureAssets(this);

      // Level runtime state
      this.baseMode = this.levelData.startMode || "sun";
      this.eclipseActive = false;
      this.eclipseEnergy = ECLIPSE_CONFIG.MAX_ENERGY;
      this.eclipseCooldown = 0;
      this.collectedCrystals = 0;
      this.elapsedSec = 0;
      this.isLevelOver = false;
      this.isPaused = false;
      this.signalStates = {};
      this.shownTutorials = new Set();

      const worldW = this.levelData.width;
      const worldH = this.levelData.height;

      PhysicsSystem.configureWorld(this, worldW, worldH);

      this.backdrop = LevelBuilder.buildBackground(this, this.levelData);
      this.world = LevelBuilder.buildWorld(this, this.levelData, this.signalStates);
      this.playerController = new PlayerController(this, this.levelData.spawn);

      PhysicsSystem.setupAllCollisions(this, this.playerController.sprite, this.world, {
        onStepFallingBlock: (fb) => EnemyHazards.triggerFallingBlock(this, fb),
        onHazardHit: () => this._damagePlayer(false),
        onCheckpoint: (cp) => this._activateCheckpoint(cp),
        onCollectCrystal: (cr) => this._collectCrystal(cr),
        onReachPortal: () => this._completeLevel(),
      });

      this.getMovementInput = InputManager.bindSceneKeyboard(this, {
        onModeToggle: () => this.toggleBaseMode(),
        onEclipse: () => this.triggerEclipse(),
        onInteract: () => this.triggerInteract(),
        onPause: () => GameUI.togglePause(),
        onRestart: () => GameUI.restartLevel(),
      });

      this.cameras.main.setBounds(0, 0, worldW, worldH);
      this.cameras.main.startFollow(this.playerController.sprite, true, 0.12, 0.12);
      this._updateCameraZoom();
      this.scale.on("resize", this._updateCameraZoom, this);

      this._applyModeVisuals(false);
      AudioEngine.setMood(this.baseMode);
      AudioEngine.startMusic();

      if (this.levelData.initialToast) {
        GameUI.showToast(this.levelData.initialToast, 4600);
      }
      this._syncHUD();

      this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
        this.scale.off("resize", this._updateCameraZoom, this);
      });
    } catch (err) {
      reportError("GameScene.create", err, "Failed to initialize chamber. Returning to menu.", {
        fatal: false,
      });
      this.isLevelOver = true;
      GameUI.exitToMenu("screen-levels");
    }
  }

  _updateCameraZoom() {
    if (!this.cameras || !this.cameras.main) return;
    const zoomX = this.scale.width / 900;
    const zoomY = this.scale.height / 520;
    const zoom = Phaser.Math.Clamp(Math.min(zoomX, zoomY), 0.56, 1.35);
    this.cameras.main.setZoom(zoom);
  }

  isSunActive() {
    return this.eclipseActive || this.baseMode === "sun";
  }

  isMoonActive() {
    return this.eclipseActive || this.baseMode === "moon";
  }

  isSignalActive(id) {
    return !!this.signalStates[id];
  }

  toggleBaseMode() {
    if (this.isLevelOver || this.isPaused) return;
    this.baseMode = this.baseMode === "sun" ? "moon" : "sun";
    AudioEngine.playModeSwitch(this.baseMode);
    if (!this.eclipseActive) {
      AudioEngine.setMood(this.baseMode);
    }
    this._applyModeVisuals(true);
    this._syncHUD();
  }

  triggerEclipse() {
    if (this.isLevelOver || this.isPaused || this.eclipseActive) return;
    if (this.eclipseCooldown > 0 || this.eclipseEnergy < ECLIPSE_CONFIG.MIN_ACTIVATION_ENERGY) {
      GameUI.showToast("Eclipse energy recharging!", 1400);
      return;
    }
    this.eclipseActive = true;
    AudioEngine.playEclipse();
    AudioEngine.setMood("eclipse");
    this.cameras.main.flash(260, 200, 140, 255, false);
    spawnBurst(this, this.playerController.x, this.playerController.y, 0xd89eff, 18);
    this._applyModeVisuals(true);
    this._syncHUD();
  }

  triggerInteract() {
    if (this.isLevelOver || this.isPaused || !this.playerController || !this.world) return;
    this.playerController.tryInteract(this.world.levers, this.world.altars, {
      eclipseActive: this.eclipseActive,
      signalStates: this.signalStates,
      onToast: (msg, ms) => GameUI.showToast(msg, ms),
    });
  }

  setPausedState(paused) {
    this.isPaused = paused;
    if (this.physics && this.physics.world) {
      this.physics.world.isPaused = paused;
    }
  }

  _applyModeVisuals(withBurst) {
    const sunOn = this.isSunActive();
    const moonOn = this.isMoonActive();

    this.world.sunPlatforms.forEach((p) => {
      p.body.enable = sunOn;
      p.setAlpha(sunOn ? 1 : 0.22);
    });
    this.world.moonPlatforms.forEach((p) => {
      p.body.enable = moonOn;
      p.setAlpha(moonOn ? 1 : p._invisibleInSun ? 0.03 : 0.2);
    });

    if (this.playerController) {
      if (sunOn) PhysicsSystem.resolvePlatformOverlap(this.playerController.sprite, this.world.sunPlatforms);
      if (moonOn) PhysicsSystem.resolvePlatformOverlap(this.playerController.sprite, this.world.moonPlatforms);
    }

    PhysicsSystem.applyGravityBlocksMode(this.world.gravityBlocks, moonOn);

    if (this.eclipseActive) {
      this.playerController.setAuraStyle(0xc887ff, 0.28);
      this.backdrop.modeTintOverlay.setFillStyle(0x9b4dff, 0.09);
    } else if (this.baseMode === "sun") {
      this.playerController.setAuraStyle(0xf5c351, 0.18);
      this.backdrop.modeTintOverlay.setFillStyle(0xf5c351, 0.035);
    } else {
      this.playerController.setAuraStyle(0x9fd7ff, 0.2);
      this.backdrop.modeTintOverlay.setFillStyle(0x2855a8, 0.08);
    }

    if (withBurst && this.playerController) {
      const col = this.eclipseActive ? 0xd89eff : this.baseMode === "sun" ? 0xf5c351 : 0x9fd7ff;
      spawnBurst(this, this.playerController.x, this.playerController.y, col, 10);
    }
  }

  _activateCheckpoint(cp) {
    if (cp._lit) return;
    cp._lit = true;
    cp.setTexture(TEXTURE_KEYS.CHECKPOINT_ON);
    this.playerController.setRespawnPoint(cp.x, cp.y - 14);
    this.playerController.healOne();
    AudioEngine.playCheckpoint();
    spawnBurst(this, cp.x, cp.y - 16, 0xffe066, 14);
    GameUI.showToast("Checkpoint Ignited!", 1800);
    this._syncHUD();
  }

  _collectCrystal(cr) {
    if (cr._collected) return;
    cr._collected = true;
    cr.disableBody(true, true);
    this.collectedCrystals = Math.min(CRYSTALS_PER_LEVEL, this.collectedCrystals + 1);
    this.eclipseEnergy = Math.min(
      ECLIPSE_CONFIG.MAX_ENERGY,
      this.eclipseEnergy + ECLIPSE_CONFIG.CRYSTAL_ENERGY_BONUS
    );
    AudioEngine.playCrystal();
    spawnBurst(this, cr.x, cr.y, 0x7ae9ff, 18);
    this._syncHUD();
  }

  _damagePlayer(fromFall) {
    if (this.isLevelOver || !this.playerController) return;
    const { damaged, defeated } = this.playerController.takeDamage(fromFall);
    if (!damaged) return;

    if (defeated) {
      this._syncHUD();
      this.isLevelOver = true;
      this.playerController.playDeath(fromFall, this.levelData.height);

      let finalized = false;
      const finishDeath = () => {
        if (finalized || !this.scene || !this.scene.isActive()) return;
        finalized = true;
        this.physics.world.isPaused = true;
        GameUI.showGameOver();
      };

      this.playerController.sprite.once(
        Phaser.Animations.Events.ANIMATION_COMPLETE_KEY + ANIM_KEYS.DEATH,
        finishDeath
      );
      this.time.delayedCall(PLAYER_CONFIG.DEATH_ANIM_SEC * 1000 + 80, finishDeath);
      return;
    }
    this._syncHUD();
  }

  _completeLevel() {
    if (this.isLevelOver) return;
    this.isLevelOver = true;
    this.physics.world.isPaused = true;

    GameStorage.recordLevelComplete(this.levelId, this.collectedCrystals, this.elapsedSec);
    spawnBurst(this, this.world.portal.x, this.world.portal.y, 0xffe58f, 26);

    if (this.levelId >= TOTAL_LEVELS) {
      AudioEngine.playVictory();
      GameUI.showVictory();
    } else {
      AudioEngine.playLevelComplete();
      GameUI.showLevelComplete(this.levelData, this.collectedCrystals, this.elapsedSec);
    }
  }

  _syncHUD() {
    if (!this.playerController || !this.levelData) return;
    GameUI.updateHUD({
      levelId: this.levelId,
      levelName: this.levelData.name,
      hearts: this.playerController.hearts,
      crystals: this.collectedCrystals,
      mode: this.eclipseActive ? "eclipse" : this.baseMode,
      baseMode: this.baseMode,
      eclipseActive: this.eclipseActive,
      energy: this.eclipseEnergy,
      cooldown: this.eclipseCooldown,
      elapsedSec: this.elapsedSec,
    });
  }

  _updateEclipseState(dt) {
    if (this.eclipseActive) {
      this.eclipseEnergy -= ECLIPSE_CONFIG.DRAIN_PER_SEC * dt;
      if (this.eclipseEnergy <= 0) {
        this.eclipseEnergy = 0;
        this.eclipseActive = false;
        this.eclipseCooldown = ECLIPSE_CONFIG.COOLDOWN_SEC;
        AudioEngine.setMood(this.baseMode);
        this._applyModeVisuals(true);
      }
    } else {
      if (this.eclipseCooldown > 0) {
        this.eclipseCooldown = Math.max(0, this.eclipseCooldown - dt);
      }
      if (this.eclipseEnergy < ECLIPSE_CONFIG.MAX_ENERGY) {
        this.eclipseEnergy = Math.min(
          ECLIPSE_CONFIG.MAX_ENERGY,
          this.eclipseEnergy + ECLIPSE_CONFIG.REGEN_PER_SEC * dt
        );
      }
    }
  }

  update(time, delta) {
    if (this.isLevelOver || this.isPaused || !this.playerController || !this.world) return;

    const dt = Math.min(delta / 1000, 0.05);
    this.elapsedSec += dt;

    this._updateEclipseState(dt);

    const inputState = this.getMovementInput();
    this.playerController.update(dt, inputState, this.levelData.height, this.world, () => this._damagePlayer(true));

    const dynamicBodies = [this.playerController.sprite];
    this.world.pushBlocks.children.iterate((b) => b && dynamicBodies.push(b));
    this.world.gravityBlocks.children.iterate((g) => g && dynamicBodies.push(g));

    PhysicsSystem.evaluatePressurePlates(this.world.plates, dynamicBodies, this.signalStates);

    const modeState = {
      sunActive: this.isSunActive(),
      moonActive: this.isMoonActive(),
      eclipseActive: this.eclipseActive,
      isSignalActive: (id) => this.isSignalActive(id),
    };
    PhysicsSystem.updateDoors(this, this.world.doors, modeState);
    PhysicsSystem.updateMovingPlatforms(this.world.movingPlatforms, modeState);
    EnemyHazards.updateSaws(this.world.saws, dt);

    this.backdrop.gears.forEach((g) => {
      g.rotation += g._dir * 0.7 * dt;
    });
    this.world.crystals.forEach((cr) => {
      if (!cr._collected) {
        cr.y = cr._baseY + Math.sin(time * 0.004 + cr._idx) * 5;
      }
    });
    this.world.portalGlow.setScale(1 + Math.sin(time * 0.005) * 0.12);

    this.playerController.updateInteractHint(this.world.levers, this.world.altars, this.eclipseActive);

    (this.levelData.tutorial || []).forEach((tut, idx) => {
      if (!this.shownTutorials.has(idx) && this.playerController.x >= tut.x) {
        this.shownTutorials.add(idx);
        GameUI.showToast(tut.text, 4200);
      }
    });

    this._syncHUD();
  }
}
