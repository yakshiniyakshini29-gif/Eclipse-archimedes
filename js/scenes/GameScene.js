/**
 * Core Playable Phaser 3 Gameplay Scene for Eclipse Archimedes.
 * Orchestrates level state, Sun/Moon/Eclipse mode transitions, Player, Physics, Hazards, and HUD sync.
 */
import { AssetLoader } from "../assets/AssetLoader.js";
import {
  ANIM_KEYS,
  CRYSTALS_PER_LEVEL,
  ECLIPSE_CONFIG,
  GRAVITY_DEFS,
  GRAVITY_ORDER,
  PLAYER_CONFIG,
  SCENE_KEYS,
  TEXTURE_KEYS,
  TIME_CONFIG,
  TOTAL_LEVELS,
} from "../config/constants.js";
import { EnemyHazards } from "../entities/Enemies.js";
import { CrystalSystem } from "../entities/CrystalSystem.js";
import { MechanicalEnemies } from "../entities/MechanicalEnemies.js";
import { PlayerController } from "../entities/Player.js";
import { LevelBuilder } from "../levels/LevelBuilder.js";
import { LevelManager } from "../levels/LevelManager.js";
import { PhysicsSystem } from "../physics/PhysicsSystem.js";
import { GearPuzzleSystem } from "../puzzles/GearPuzzleSystem.js";
import { LaserPuzzleSystem } from "../puzzles/LaserPuzzleSystem.js";
import { MechanismSystem } from "../puzzles/MechanismSystem.js";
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
      this.gravityDir = "down";
      this.timeSlowActive = false;
      this.timeEnergy = TIME_CONFIG.MAX_ENERGY;
      this.timeCooldown = 0;
      this.baseCameraZoom = 1;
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
      this.onGearToast = (msg, ms) => GameUI.showToast(msg, ms);
      this.world = LevelBuilder.buildWorld(this, this.levelData, this.signalStates);
      this.playerController = new PlayerController(this, this.levelData.spawn);

      PhysicsSystem.setupAllCollisions(this, this.playerController.sprite, this.world, {
        onStepFallingBlock: (fb) => EnemyHazards.triggerFallingBlock(this, fb),
        onHazardHit: (respawnAtCheckpoint = false) => this._damagePlayer(!!respawnAtCheckpoint),
        onBladeHit: (saw) => {
          if (this.playerController && this.playerController.invulnTimer <= 0) {
            AudioEngine.playBladeHit();
            spawnBurst(this, saw.x, saw.y, 0xff6b7a, 14);
          }
          this._damagePlayer(false);
        },
        onTouchLockedDoor: (door) =>
          MechanismSystem.onPlayerTouchLockedDoor(this, door, this.world, this.signalStates),
        onGravitySwitch: (sw) => this._onGravitySwitch(sw, false),
        onCheckpoint: (cp) => this._activateCheckpoint(cp),
        onCollectCrystal: (cr) => this._collectCrystal(cr),
        onReachPortal: () => this._completeLevel(),
      });

      this.getMovementInput = InputManager.bindSceneKeyboard(this, {
        onModeToggle: () => this.toggleBaseMode(),
        onEclipse: () => this.triggerEclipse(),
        onAction: () => this.triggerInteract(),
        onGravity: () => this.triggerGravityShift(),
        onTime: () => this.triggerTimeManipulation(),
        onPause: () => GameUI.togglePause(),
        onRestart: () => GameUI.restartLevel(),
      });

      this.cameras.main.setBounds(0, 0, worldW, worldH);
      this.cameras.main.startFollow(this.playerController.sprite, true, 0.12, 0.12);
      this._updateCameraZoom();
      this.scale.on("resize", this._updateCameraZoom, this);

      this._applyModeVisuals(false);
      this._applyGravityVisuals(false);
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
    this.baseCameraZoom = zoom;
    this.cameras.main.setZoom(this.timeSlowActive ? zoom * 1.035 : zoom);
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
    this.playerController.tryInteract(
      this.world.levers,
      this.world.altars,
      this.world.gravitySwitches,
      this.world.gearPuzzles,
      this.world.energySwitches,
      {
        sunActive: this.isSunActive(),
        moonActive: this.isMoonActive(),
        eclipseActive: this.eclipseActive,
        signalStates: this.signalStates,
        laserSystem: this.world.laserSystem,
        onToast: (msg, ms) => GameUI.showToast(msg, ms),
        onTriggerGravitySwitch: (sw) => this._onGravitySwitch(sw, true),
      }
    );
  }

  setGravityDirection(dir, animate = true) {
    if (this.isLevelOver || this.isPaused || !this.playerController) return;
    const validDir = GRAVITY_DEFS[dir] ? dir : "down";
    const changed = validDir !== this.gravityDir;
    this.gravityDir = validDir;
    this.playerController.setGravityDirection(validDir, this.world, animate);
    this._applyGravityVisuals(animate && changed);
    if (changed) {
      AudioEngine.playGravityShift(validDir);
      GameUI.showToast(`Gravity: ${GRAVITY_DEFS[validDir].label}`, 1200);
    }
    this._syncHUD();
  }

  triggerGravityShift() {
    if (this.isLevelOver || this.isPaused || !this.playerController) return;
    const idx = GRAVITY_ORDER.indexOf(this.gravityDir);
    const nextDir = GRAVITY_ORDER[(idx + 1) % GRAVITY_ORDER.length];
    this.setGravityDirection(nextDir, true);
  }

  _onGravitySwitch(sw, fromAction = false) {
    if (!sw || this.isLevelOver || this.isPaused) return;
    const now = this.time.now;
    if (!fromAction && now < (sw._cooldownUntil || 0)) return;

    let targetDir = sw._dir || "cycle";
    if (targetDir === "cycle") {
      const idx = GRAVITY_ORDER.indexOf(this.gravityDir);
      targetDir = GRAVITY_ORDER[(idx + 1) % GRAVITY_ORDER.length];
    } else if (fromAction && this.gravityDir === targetDir) {
      targetDir = "down";
    }

    if (!fromAction && this.gravityDir === targetDir) return;

    sw._cooldownUntil = now + 750;
    this.tweens.add({
      targets: sw,
      scaleX: 1.32,
      scaleY: 1.32,
      duration: 140,
      yoyo: true,
      ease: "Back.easeOut",
    });
    spawnBurst(this, sw.x, sw.y, GRAVITY_DEFS[targetDir].streamColor, 14);
    this.setGravityDirection(targetDir, true);
  }

  _applyGravityVisuals(withFX) {
    const def = GRAVITY_DEFS[this.gravityDir] || GRAVITY_DEFS.down;
    const isHoriz = def.gx !== 0;

    if (this.backdrop && this.backdrop.gravityStreams) {
      this.backdrop.gravityStreams.forEach((st) => {
        st.setFillStyle(def.streamColor, this.gravityDir === "down" ? 0.14 : 0.28);
        st.setSize(isHoriz ? 22 : 3, isHoriz ? 3 : 22);
      });
    }

    if (!this.eclipseActive && !this.timeSlowActive && this.playerController) {
      this.playerController.setAuraStyle(def.auraColor, this.gravityDir === "down" ? 0.18 : 0.26);
    }

    if (withFX && this.playerController) {
      // Shockwave ring + directional burst + subtle shake
      const ring = this.add
        .circle(this.playerController.x, this.playerController.y, 14)
        .setStrokeStyle(2.5, def.streamColor, 0.85)
        .setDepth(21);
      this.tweens.add({
        targets: ring,
        scale: 3.4,
        alpha: 0,
        duration: 280,
        ease: "Cubic.easeOut",
        onComplete: () => ring.destroy(),
      });
      spawnBurst(this, this.playerController.x, this.playerController.y, def.streamColor, 16);
      this.cameras.main.shake(75, 0.004);
    }
  }

  _spawnTimeDistortionWave(color) {
    if (!this.playerController) return;
    const ring = this.add
      .circle(this.playerController.x, this.playerController.y, 18)
      .setStrokeStyle(3, color, 0.9)
      .setDepth(23);
    this.tweens.add({
      targets: ring,
      scale: 5.5,
      alpha: 0,
      duration: 360,
      ease: "Cubic.easeOut",
      onComplete: () => ring.destroy(),
    });
  }

  _setTimeSlowState(active, { fromDepletion = false } = {}) {
    if (this.timeSlowActive === active) return;
    this.timeSlowActive = active;

    if (active) {
      AudioEngine.playTimeSlowStart();
      this._spawnTimeDistortionWave(0x72e0ff);
      spawnBurst(this, this.playerController.x, this.playerController.y, 0x72e0ff, 18);
      if (this.cameras && this.cameras.main) {
        this.tweens.add({
          targets: this.cameras.main,
          zoom: (this.baseCameraZoom || 1) * 1.035,
          duration: 240,
          ease: "Cubic.easeOut",
        });
      }
      GameUI.showToast("Chronos Slow Active!", 1400);
    } else {
      this.timeCooldown = fromDepletion ? TIME_CONFIG.COOLDOWN_SEC : TIME_CONFIG.COOLDOWN_SEC * 0.5;
      AudioEngine.playTimeSlowEnd();
      this._spawnTimeDistortionWave(0xc887ff);
      if (this.cameras && this.cameras.main) {
        this.tweens.add({
          targets: this.cameras.main,
          zoom: this.baseCameraZoom || 1,
          duration: 220,
          ease: "Cubic.easeOut",
        });
      }
      GameUI.showToast(fromDepletion ? "Chronos Energy Depleted!" : "Chronos Flow Restored", 1200);
    }

    this._applyModeVisuals(false);
    this._syncHUD();
  }

  triggerTimeManipulation() {
    if (this.isLevelOver || this.isPaused || !this.playerController) return;
    if (this.timeSlowActive) {
      this._setTimeSlowState(false, { fromDepletion: false });
      return;
    }
    if (this.timeCooldown > 0 || this.timeEnergy < TIME_CONFIG.MIN_ACTIVATION_ENERGY) {
      AudioEngine.playClick();
      GameUI.showToast("Chronos energy recharging!", 1200);
      return;
    }
    this._setTimeSlowState(true);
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

    if (this.timeSlowActive) {
      this.backdrop.modeTintOverlay.setFillStyle(0x4be3ff, 0.11);
    } else if (this.eclipseActive) {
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
    this.playerController.setRespawnPoint(cp.x, cp.y - 14, this.gravityDir);
    this.playerController.healOne();
    AudioEngine.playCheckpoint();
    spawnBurst(this, cp.x, cp.y - 16, 0xffe066, 14);
    GameUI.showToast("Checkpoint Ignited!", 1800);
    this._syncHUD();
  }

  _collectCrystal(cr) {
    const result = CrystalSystem.collect(this, cr);
    if (!result) return;

    const { idx, type, spec } = result;
    this.collectedCrystals = Math.min(CRYSTALS_PER_LEVEL, this.collectedCrystals + 1);
    this.eclipseEnergy = Math.min(ECLIPSE_CONFIG.MAX_ENERGY, this.eclipseEnergy + spec.eclipseBonus);
    this.timeEnergy = Math.min(TIME_CONFIG.MAX_ENERGY, this.timeEnergy + spec.timeBonus);

    GameStorage.recordCrystalCollected(this.levelId, idx, type);
    AudioEngine.playCrystal(type);
    this._syncHUD();
  }

  _damagePlayer(fromFall) {
    if (this.isLevelOver || !this.playerController) return;
    const { damaged, defeated } = this.playerController.takeDamage(fromFall, this.world);
    if (!damaged) return;

    if (fromFall && !defeated) {
      this.gravityDir = this.playerController.gravityDir;
      this._applyGravityVisuals(false);
    }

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

    const crystalSlots = this._getCrystalSlots();
    GameStorage.recordLevelComplete(this.levelId, this.collectedCrystals, this.elapsedSec, crystalSlots);
    spawnBurst(this, this.world.portal.x, this.world.portal.y, 0xffe58f, 26);

    if (this.levelId >= TOTAL_LEVELS) {
      AudioEngine.playVictory();
      GameUI.showVictory();
    } else {
      AudioEngine.playLevelComplete();
      GameUI.showLevelComplete(this.levelData, this.collectedCrystals, this.elapsedSec, crystalSlots);
    }
  }

  _getCrystalSlots() {
    return (this.world && this.world.crystals ? this.world.crystals : []).map((cr) => ({
      type: cr._type || "blue",
      collected: !!cr._collected,
      saved: !!cr._previouslySaved || !!cr._collected,
    }));
  }

  _syncHUD() {
    if (!this.playerController || !this.levelData) return;
    GameUI.updateHUD({
      levelId: this.levelId,
      levelName: this.levelData.name,
      hearts: this.playerController.hearts,
      crystals: this.collectedCrystals,
      crystalSlots: this._getCrystalSlots(),
      totalCrystals: GameStorage.getTotalCrystals(),
      mode: this.eclipseActive ? "eclipse" : this.baseMode,
      baseMode: this.baseMode,
      eclipseActive: this.eclipseActive,
      energy: this.eclipseEnergy,
      cooldown: this.eclipseCooldown,
      timeSlowActive: this.timeSlowActive,
      timeEnergy: this.timeEnergy,
      timeCooldown: this.timeCooldown,
      gravityDir: this.gravityDir,
      elapsedSec: this.elapsedSec,
    });
  }

  _updateTimeState(dt) {
    if (this.timeSlowActive) {
      this.timeEnergy -= TIME_CONFIG.DRAIN_PER_SEC * dt;
      if (this.timeEnergy <= 0) {
        this.timeEnergy = 0;
        this._setTimeSlowState(false, { fromDepletion: true });
      }
    } else {
      if (this.timeCooldown > 0) {
        this.timeCooldown = Math.max(0, this.timeCooldown - dt);
      }
      if (this.timeEnergy < TIME_CONFIG.MAX_ENERGY) {
        this.timeEnergy = Math.min(
          TIME_CONFIG.MAX_ENERGY,
          this.timeEnergy + TIME_CONFIG.REGEN_PER_SEC * dt
        );
      }
    }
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
    this._updateTimeState(dt);
    const worldScale = this.timeSlowActive ? TIME_CONFIG.SLOW_SCALE : 1;
    const worldDt = dt * worldScale;
    this.elapsedSec += worldDt;

    this._updateEclipseState(dt);

    const inputState = this.getMovementInput();
    this.playerController.update(
      dt,
      inputState,
      this.levelData.width,
      this.levelData.height,
      this.world,
      () => this._damagePlayer(true)
    );

    const dynamicBodies = [this.playerController.sprite];
    this.world.pushBlocks.children.iterate((b) => b && dynamicBodies.push(b));
    this.world.gravityBlocks.children.iterate((g) => g && dynamicBodies.push(g));

    PhysicsSystem.evaluatePressurePlates(this, this.world.plates, dynamicBodies, this.signalStates);
    MechanismSystem.evaluateMultiMechanisms(this, this.world.multiMechanisms, this.world, this.signalStates);

    const modeState = {
      sunActive: this.isSunActive(),
      moonActive: this.isMoonActive(),
      eclipseActive: this.eclipseActive,
      timeScale: worldScale,
      signalStates: this.signalStates,
      isSignalActive: (id) => this.isSignalActive(id),
    };
    MechanismSystem.updateDoors(this, this.world.doors, this.world, worldDt, modeState);
    PhysicsSystem.updateMovingPlatforms(this.world.movingPlatforms, modeState);
    PhysicsSystem.updateDisappearingPlatforms(this, this.world.disappearingPlatforms, worldDt);
    PhysicsSystem.updateRotatingPlatforms(this.world.rotatingPlatforms, worldDt, worldScale);
    EnemyHazards.updateFallingBlocks(this.world.fallingBlocks, worldDt, worldScale);
    EnemyHazards.updateMovingSpikes(this.world.movingSpikes, worldScale);
    EnemyHazards.updateTimedSpikes(this, this.world.timedSpikes, worldDt);
    EnemyHazards.updateSaws(this, this.world.saws, worldDt, worldScale);
    LaserPuzzleSystem.update(
      this,
      this.world,
      worldDt,
      this.signalStates,
      this.playerController.sprite,
      (seg) => {
        AudioEngine.playLaserHit();
        spawnBurst(this, this.playerController.x, this.playerController.y, seg.color || 0xff4b6e, 14);
        this._damagePlayer(false);
      }
    );
    MechanicalEnemies.update(this, this.world, worldDt, this.playerController, {
      onPlayerDamage: () => this._damagePlayer(false),
    });

    this.backdrop.gears.forEach((g) => {
      g.rotation += g._dir * 0.7 * worldDt;
    });
    GearPuzzleSystem.update(this.world.gearPuzzles, worldDt);

    const gDef = GRAVITY_DEFS[this.gravityDir] || GRAVITY_DEFS.down;
    const viewW = Math.max(this.scale.width, 1280);
    const viewH = Math.max(this.scale.height, 800);
    (this.backdrop.gravityStreams || []).forEach((st) => {
      st.x += gDef.gx * st._speed * dt;
      st.y += gDef.gy * st._speed * dt;
      if (st.y > viewH + 30) st.y = -30;
      else if (st.y < -30) st.y = viewH + 30;
      if (st.x > viewW + 30) st.x = -30;
      else if (st.x < -30) st.x = viewW + 30;
    });

    (this.backdrop.timeMotes || []).forEach((tm) => {
      if (this.timeSlowActive) {
        tm.x += tm._vx * dt * 0.5;
        tm.y += tm._vy * dt * 0.5;
        if (tm.y < -20) tm.y = viewH + 20;
        if (tm.x < -20) tm.x = viewW + 20;
        else if (tm.x > viewW + 20) tm.x = -20;
        const pulse = 0.45 + 0.35 * Math.sin(time * 0.005 + tm._phase);
        tm.setAlpha(pulse);
      } else if (tm.alpha > 0) {
        tm.setAlpha(Math.max(0, tm.alpha - dt * 3));
      }
    });

    (this.world.gravitySwitches || []).forEach((sw, idx) => {
      sw.y = sw._baseY + Math.sin(time * 0.004 + idx) * 3;
    });

    CrystalSystem.update(
      this.world.crystals,
      time,
      this.playerController.x,
      this.playerController.y,
      { moonActive: this.isMoonActive(), eclipseActive: this.eclipseActive }
    );
    this.world.portalGlow.setScale(1 + Math.sin(time * 0.005) * 0.12);

    this.playerController.updateInteractHint(
      this.world.levers,
      this.world.altars,
      this.world.gravitySwitches,
      this.world.gearPuzzles,
      this.world.energySwitches,
      {
        sunActive: this.isSunActive(),
        moonActive: this.isMoonActive(),
        eclipseActive: this.eclipseActive,
      },
      this.world.laserSystem
    );

    (this.levelData.tutorial || []).forEach((tut, idx) => {
      if (!this.shownTutorials.has(idx) && this.playerController.x >= tut.x) {
        this.shownTutorials.add(idx);
        GameUI.showToast(tut.text, 4200);
      }
    });

    this._syncHUD();
  }
}
