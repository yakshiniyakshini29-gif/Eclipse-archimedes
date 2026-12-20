/**
 * DOM UI Screens, HUD, Settings, and Error Banner Controller for Eclipse Archimedes.
 */
import { CRYSTALS_PER_LEVEL, ECLIPSE_CONFIG, SCENE_KEYS, TOTAL_LEVELS } from "../config/constants.js";
import { LevelManager } from "../levels/LevelManager.js";
import { AudioEngine } from "../services/audio.js";
import { GameStorage } from "../services/storage.js";
import { reportError } from "../utils/errors.js";
import { formatTime } from "../utils/math.js";
import { InputManager } from "./InputManager.js";

class UIController {
  constructor() {
    this.game = null;
    this.currentLevelId = 1;
    this.returnScreenFromSettings = "screen-menu";
    this.toastTimer = null;
    this.errorTimer = null;
    this.resetArmed = false;
    this.resetTimer = null;
    this.orientDismissed = false;
  }

  init(phaserGame) {
    this.game = phaserGame;
    this._bindButtons();
    this._bindTouchControls();
    this._bindSettings();
    this._bindOrientationHint();
    this._bindErrorBanner();
    this._refreshMenuStats();
    this._refreshAudioUI();
    this.showScreen("screen-menu");
  }

  _el(id) {
    return document.getElementById(id);
  }

  _activeGameScene() {
    if (!this.game || !this.game.scene) return null;
    const sc = this.game.scene.getScene(SCENE_KEYS.GAME);
    if (sc && this.game.scene.isActive(SCENE_KEYS.GAME)) return sc;
    return null;
  }

  showScreen(screenId) {
    const screens = document.querySelectorAll(".ui-screen");
    screens.forEach((s) => s.classList.remove("active"));
    if (screenId) {
      const target = this._el(screenId);
      if (target) target.classList.add("active");
    }
    const hud = this._el("screen-hud");
    if (!hud) return;
    if (screenId === null) {
      hud.classList.remove("hidden");
    } else if (
      screenId === "screen-menu" ||
      screenId === "screen-levels" ||
      screenId === "screen-howto" ||
      screenId === "screen-credits" ||
      (screenId === "screen-settings" && this.returnScreenFromSettings === "screen-menu")
    ) {
      hud.classList.add("hidden");
    }
  }

  _unlockAudio() {
    AudioEngine.init();
    AudioEngine.startMusic();
  }

  _toggleMute() {
    const nextMuted = !GameStorage.data.muted;
    GameStorage.setAudioSettings({ muted: nextMuted });
    AudioEngine.setMuted(nextMuted);
    this._refreshAudioUI();
  }

  _bindButtons() {
    const click = (id, fn) => {
      const el = this._el(id);
      if (!el) return;
      el.addEventListener("click", () => {
        this._unlockAudio();
        AudioEngine.playClick();
        fn();
      });
    };

    // Main Menu
    click("btn-play", () => {
      this.startLevel(1);
    });
    click("btn-continue", () => {
      this.startLevel(GameStorage.getContinueLevel());
    });
    click("btn-levels", () => {
      this._renderLevelGrid();
      this.showScreen("screen-levels");
    });
    click("btn-how-to-play", () => this.showScreen("screen-howto"));
    click("btn-settings", () => {
      this.returnScreenFromSettings = "screen-menu";
      this.showScreen("screen-settings");
    });
    click("btn-credits", () => this.showScreen("screen-credits"));

    // Back buttons
    click("btn-levels-back", () => {
      this._refreshMenuStats();
      this.showScreen("screen-menu");
    });
    click("btn-howto-back", () => this.showScreen("screen-menu"));
    click("btn-settings-back", () => {
      this.showScreen(this.returnScreenFromSettings);
    });
    click("btn-credits-back", () => this.showScreen("screen-menu"));

    // HUD Buttons
    click("btn-hud-sound", () => this._toggleMute());
    click("btn-hud-restart", () => this.restartLevel());
    click("btn-hud-pause", () => this.togglePause());

    // Pause Menu
    click("btn-pause-resume", () => this.resumeLevel());
    click("btn-pause-restart", () => this.restartLevel());
    click("btn-pause-settings", () => {
      this.returnScreenFromSettings = "screen-pause";
      this.showScreen("screen-settings");
    });
    click("btn-pause-menu", () => this.exitToMenu("screen-menu"));

    // Game Over
    click("btn-gameover-retry", () => this.restartLevel());
    click("btn-gameover-levels", () => this.exitToMenu("screen-levels"));
    click("btn-gameover-menu", () => this.exitToMenu("screen-menu"));

    // Level Complete
    click("btn-complete-next", () => {
      const next = Math.min(TOTAL_LEVELS, this.currentLevelId + 1);
      this.startLevel(next);
    });
    click("btn-complete-replay", () => this.startLevel(this.currentLevelId));
    click("btn-complete-levels", () => this.exitToMenu("screen-levels"));

    // Victory
    click("btn-victory-levels", () => this.exitToMenu("screen-levels"));
    click("btn-victory-menu", () => this.exitToMenu("screen-menu"));
  }

  _bindTouchControls() {
    InputManager.bindTouchControls({
      onAudioUnlock: () => this._unlockAudio(),
      onAction: () => {
        const sc = this._activeGameScene();
        if (sc) sc.triggerInteract();
      },
      onGravity: () => {
        const sc = this._activeGameScene();
        if (sc) sc.triggerGravityShift();
      },
      onTime: () => {
        const sc = this._activeGameScene();
        if (sc) sc.triggerTimeManipulation();
      },
      onModeToggle: () => {
        const sc = this._activeGameScene();
        if (sc) sc.toggleBaseMode();
      },
      onEclipse: () => {
        const sc = this._activeGameScene();
        if (sc) sc.triggerEclipse();
      },
    });
  }

  _bindSettings() {
    const musicSlider = this._el("slider-music");
    const sfxSlider = this._el("slider-sfx");
    const muteBtn = this._el("btn-settings-mute");
    const resetBtn = this._el("btn-reset-progress");

    if (musicSlider) {
      musicSlider.addEventListener("input", () => {
        this._unlockAudio();
        const v = Number(musicSlider.value) / 100;
        AudioEngine.setMusicVolume(v);
        GameStorage.setAudioSettings({ musicVolume: v });
        const lbl = this._el("lbl-music-vol");
        if (lbl) lbl.textContent = `${musicSlider.value}%`;
      });
    }

    if (sfxSlider) {
      sfxSlider.addEventListener("input", () => {
        this._unlockAudio();
        const v = Number(sfxSlider.value) / 100;
        AudioEngine.setSfxVolume(v);
        GameStorage.setAudioSettings({ sfxVolume: v });
        const lbl = this._el("lbl-sfx-vol");
        if (lbl) lbl.textContent = `${sfxSlider.value}%`;
      });
    }

    if (muteBtn) {
      muteBtn.addEventListener("click", () => {
        this._unlockAudio();
        this._toggleMute();
        AudioEngine.playClick();
      });
    }

    if (resetBtn) {
      resetBtn.addEventListener("click", () => {
        this._unlockAudio();
        if (!this.resetArmed) {
          this.resetArmed = true;
          resetBtn.textContent = "Tap Again to Confirm";
          clearTimeout(this.resetTimer);
          this.resetTimer = setTimeout(() => {
            this.resetArmed = false;
            resetBtn.textContent = "Reset";
          }, 3000);
          return;
        }
        clearTimeout(this.resetTimer);
        this.resetArmed = false;
        resetBtn.textContent = "Reset";
        GameStorage.resetProgress();
        this._refreshMenuStats();
        this._renderLevelGrid();
        AudioEngine.playDoor();
      });
    }
  }

  _bindOrientationHint() {
    const hint = this._el("orientation-hint");
    const btn = this._el("btn-dismiss-orient");
    if (!hint || !btn) return;

    const check = () => {
      const isNarrowPortrait = window.innerHeight > window.innerWidth && window.innerWidth < 700;
      hint.classList.toggle("hidden", !(isNarrowPortrait && !this.orientDismissed));
    };

    btn.addEventListener("click", () => {
      this.orientDismissed = true;
      hint.classList.add("hidden");
    });
    window.addEventListener("resize", check);
    check();
  }

  _bindErrorBanner() {
    const closeBtn = this._el("btn-dismiss-error");
    const banner = this._el("error-banner");
    if (closeBtn && banner) {
      closeBtn.addEventListener("click", () => {
        banner.classList.add("hidden");
      });
    }
  }

  showError(message, { fatal = false } = {}) {
    const banner = this._el("error-banner");
    const textEl = this._el("error-banner-text");
    if (!banner || !textEl) return;

    textEl.textContent = message || "An unexpected error occurred.";
    banner.classList.toggle("fatal", !!fatal);
    banner.classList.remove("hidden");

    clearTimeout(this.errorTimer);
    if (!fatal) {
      this.errorTimer = setTimeout(() => {
        banner.classList.add("hidden");
      }, 6000);
    }
  }

  _refreshAudioUI() {
    const d = GameStorage.data;
    const mPct = Math.round(d.musicVolume * 100);
    const sPct = Math.round(d.sfxVolume * 100);

    const sliderMusic = this._el("slider-music");
    const lblMusic = this._el("lbl-music-vol");
    const sliderSfx = this._el("slider-sfx");
    const lblSfx = this._el("lbl-sfx-vol");
    const muteBtn = this._el("btn-settings-mute");
    const hudSound = this._el("btn-hud-sound");

    if (sliderMusic) sliderMusic.value = mPct;
    if (lblMusic) lblMusic.textContent = `${mPct}%`;
    if (sliderSfx) sliderSfx.value = sPct;
    if (lblSfx) lblSfx.textContent = `${sPct}%`;
    if (muteBtn) muteBtn.textContent = d.muted ? "Sound MUTED" : "Sound ON";
    if (hudSound) hudSound.innerHTML = d.muted ? "&#128263;" : "&#128266;";
  }

  _refreshMenuStats() {
    const totalEl = this._el("menu-total-crystals");
    const unlockedEl = this._el("menu-unlocked-count");
    const continueBadge = this._el("continue-chamber-badge");
    const continueBtn = this._el("btn-continue");
    const continueLvl = GameStorage.getContinueLevel();

    if (totalEl) totalEl.textContent = GameStorage.getTotalCrystals();
    if (unlockedEl) unlockedEl.textContent = GameStorage.data.unlockedLevel || 1;
    if (continueBadge) continueBadge.textContent = `CH. ${continueLvl}`;
    if (continueBtn) {
      continueBtn.classList.toggle("has-progress", GameStorage.hasSavedProgress());
    }
  }

  _renderLevelGrid() {
    const grid = this._el("levels-grid");
    if (!grid) return;
    grid.innerHTML = "";

    const totalEl = this._el("levels-total-crystals");
    if (totalEl) totalEl.textContent = GameStorage.getTotalCrystals();

    LevelManager.getAllLevels().forEach((lvl) => {
      const unlocked = GameStorage.isUnlocked(lvl.id);
      const crystals = GameStorage.getLevelCrystals(lvl.id);
      const best = GameStorage.getBestTime(lvl.id);

      const card = document.createElement("button");
      card.className = `level-tile ${unlocked ? "" : "locked"}`;
      card.disabled = !unlocked;

      let crystalHtml = "";
      for (let i = 0; i < CRYSTALS_PER_LEVEL; i++) {
        crystalHtml += `<span class="tile-gem ${i < crystals ? "lit" : ""}">&#9670;</span>`;
      }

      card.innerHTML = `
        <div class="level-tile-num">${unlocked ? `CHAMBER ${lvl.id}` : `&#128274; CHAMBER ${lvl.id}`}</div>
        <div class="level-tile-name">${lvl.name}</div>
        <div class="level-tile-crystals">${crystalHtml}${best !== undefined ? `<span style="margin-left:auto;font-size:10px;color:#a6b0cc;">${formatTime(best)}</span>` : ""}</div>
      `;

      if (unlocked) {
        card.addEventListener("click", () => {
          this._unlockAudio();
          AudioEngine.playClick();
          this.startLevel(lvl.id);
        });
      }
      grid.appendChild(card);
    });
  }

  startLevel(levelId) {
    if (!this.game || !this.game.scene) {
      reportError("GameUI.startLevel", new Error("Phaser game not initialized"), "Game engine is not ready.");
      return;
    }

    this.currentLevelId = levelId;
    GameStorage.setLastPlayedLevel(levelId);
    InputManager.clearInputs();
    this.showScreen(null);

    try {
      if (this.game.scene.isActive(SCENE_KEYS.BOOT)) {
        this.game.scene.stop(SCENE_KEYS.BOOT);
      }
      if (this.game.scene.isActive(SCENE_KEYS.MENU_BG)) {
        this.game.scene.stop(SCENE_KEYS.MENU_BG);
      }
      if (this.game.scene.isActive(SCENE_KEYS.GAME)) {
        this.game.scene.stop(SCENE_KEYS.GAME);
      }
      this.game.scene.start(SCENE_KEYS.GAME, { levelId });
    } catch (err) {
      reportError("GameUI.startLevel", err, `Could not start Chamber ${levelId}.`);
    }
  }

  restartLevel() {
    this.startLevel(this.currentLevelId);
  }

  togglePause() {
    const sc = this._activeGameScene();
    if (!sc || sc.isLevelOver) return;
    if (sc.isPaused) {
      this.resumeLevel();
    } else {
      sc.setPausedState(true);
      InputManager.clearInputs();
      const titleEl = this._el("pause-level-title");
      if (titleEl) titleEl.textContent = `${sc.levelId}. ${sc.levelData.name}`;
      this.showScreen("screen-pause");
    }
  }

  resumeLevel() {
    const sc = this._activeGameScene();
    if (sc) sc.setPausedState(false);
    this.showScreen(null);
  }

  exitToMenu(targetScreen) {
    InputManager.clearInputs();
    if (this.game && this.game.scene) {
      if (this.game.scene.isActive(SCENE_KEYS.GAME)) {
        this.game.scene.stop(SCENE_KEYS.GAME);
      }
      if (!this.game.scene.isActive(SCENE_KEYS.MENU_BG)) {
        this.game.scene.start(SCENE_KEYS.MENU_BG);
      }
    }
    AudioEngine.setMood("menu");
    this._refreshMenuStats();
    if (targetScreen === "screen-levels") {
      this._renderLevelGrid();
    }
    this.showScreen(targetScreen);
  }

  showGameOver() {
    InputManager.clearInputs();
    this.showScreen("screen-gameover");
  }

  showLevelComplete(levelData, crystals, elapsedSec, crystalSlots = []) {
    InputManager.clearInputs();
    const nameEl = this._el("complete-level-name");
    const countEl = this._el("complete-crystal-count");
    const totalEl = this._el("complete-total-crystals");
    const timeEl = this._el("complete-time");
    const bestEl = this._el("complete-best-time");

    if (nameEl) nameEl.textContent = `${levelData.id}. ${levelData.name}`;
    if (countEl) countEl.textContent = `${crystals} / ${CRYSTALS_PER_LEVEL}`;
    if (totalEl) totalEl.textContent = `${GameStorage.getTotalCrystals()} / ${TOTAL_LEVELS * CRYSTALS_PER_LEVEL}`;
    if (timeEl) timeEl.textContent = formatTime(elapsedSec);
    const best = GameStorage.getBestTime(levelData.id);
    if (bestEl) bestEl.textContent = formatTime(best !== undefined ? best : elapsedSec);

    document.querySelectorAll("#complete-crystals .big-crystal-slot").forEach((slotEl, idx) => {
      const slot = crystalSlots[idx];
      const type = slot ? slot.type : "blue";
      const lit = slot ? slot.collected : idx < crystals;
      slotEl.className = `big-crystal-slot type-${type}${lit ? " lit" : ""}`;
      const tag = slotEl.querySelector(".big-crystal-tag");
      if (tag) tag.textContent = type.toUpperCase();
    });
    this.showScreen("screen-complete");
  }

  showVictory() {
    InputManager.clearInputs();
    const totalEl = this._el("victory-total-crystals");
    if (totalEl) totalEl.textContent = `${GameStorage.getTotalCrystals()} / ${TOTAL_LEVELS * CRYSTALS_PER_LEVEL}`;
    this.showScreen("screen-victory");
  }

  showToast(text, durationMs = 3000) {
    const el = this._el("hud-toast");
    if (!el) return;
    el.textContent = text;
    el.classList.remove("hidden");
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => {
      el.classList.add("hidden");
    }, durationMs);
  }

  updateHUD(state) {
    const heartsWrap = this._el("hud-hearts");
    if (heartsWrap) {
      const heartEls = heartsWrap.children;
      for (let i = 0; i < heartEls.length; i++) {
        heartEls[i].classList.toggle("full", i < state.hearts);
      }
    }

    const crystalsWrap = this._el("hud-crystals");
    if (crystalsWrap) {
      const slots = state.crystalSlots || [];
      crystalsWrap.querySelectorAll(".crystal-dot").forEach((d, idx) => {
        const slot = slots[idx];
        const type = slot ? slot.type : "blue";
        const lit = slot ? slot.collected : idx < state.crystals;
        d.className = `crystal-dot type-${type}${lit ? " lit" : ""}`;
      });
    }
    const crystalText = this._el("hud-crystal-text");
    if (crystalText) crystalText.textContent = `${state.crystals}/${CRYSTALS_PER_LEVEL}`;
    const totalCrystalText = this._el("hud-total-crystals");
    if (totalCrystalText) {
      const total = state.totalCrystals !== undefined ? state.totalCrystals : GameStorage.getTotalCrystals();
      totalCrystalText.innerHTML = `&#9670; ${total}/${TOTAL_LEVELS * CRYSTALS_PER_LEVEL}`;
    }

    const levelName = this._el("hud-level-name");
    if (levelName) levelName.textContent = `${state.levelId}. ${state.levelName}`;

    const timerEl = this._el("hud-timer");
    if (timerEl) timerEl.textContent = formatTime(state.elapsedSec);

    const badge = this._el("hud-mode-badge");
    if (badge) {
      badge.className = `mode-badge ${state.mode}`;
      badge.textContent = state.mode.toUpperCase();
    }

    const energyFill = this._el("hud-energy-fill");
    if (energyFill) {
      energyFill.style.width = `${Math.max(0, Math.min(100, state.energy))}%`;
    }

    const timeFill = this._el("hud-time-fill");
    if (timeFill) {
      const tVal = state.timeEnergy !== undefined ? state.timeEnergy : 100;
      timeFill.style.width = `${Math.max(0, Math.min(100, tVal))}%`;
    }

    const timeBadge = this._el("hud-time-badge");
    if (timeBadge) {
      timeBadge.classList.toggle("active", !!state.timeSlowActive);
    }

    const hudRoot = this._el("screen-hud");
    if (hudRoot) {
      hudRoot.classList.toggle("time-distorted", !!state.timeSlowActive);
    }

    const modeBtn = this._el("touch-mode");
    if (modeBtn) {
      modeBtn.classList.toggle("sun-state", state.baseMode === "sun");
      modeBtn.classList.toggle("moon-state", state.baseMode === "moon");
    }
    const modeIcon = this._el("touch-mode-icon");
    if (modeIcon) modeIcon.innerHTML = state.baseMode === "sun" ? "&#9728;" : "&#9790;";

    const modeLabel = this._el("touch-mode-label");
    if (modeLabel) modeLabel.textContent = state.baseMode.toUpperCase();

    const ecBtn = this._el("touch-eclipse");
    const cdBadge = this._el("eclipse-cd-badge");
    if (ecBtn) {
      ecBtn.classList.toggle("active-eclipse", state.eclipseActive);
      const onCd = state.cooldown > 0;
      ecBtn.classList.toggle("on-cooldown", onCd || state.energy < ECLIPSE_CONFIG.MIN_ACTIVATION_ENERGY);
      if (cdBadge) {
        if (onCd) {
          cdBadge.classList.remove("hidden");
          cdBadge.textContent = Math.ceil(state.cooldown);
        } else {
          cdBadge.classList.add("hidden");
        }
      }
    }

    const timeBtn = this._el("touch-time");
    const timeCdBadge = this._el("time-cd-badge");
    if (timeBtn) {
      timeBtn.classList.toggle("active-time", !!state.timeSlowActive);
      const tOnCd = (state.timeCooldown || 0) > 0;
      const lowEnergy = !state.timeSlowActive && (state.timeEnergy !== undefined && state.timeEnergy < 25);
      timeBtn.classList.toggle("on-cooldown", tOnCd || lowEnergy);
      if (timeCdBadge) {
        if (tOnCd) {
          timeCdBadge.classList.remove("hidden");
          timeCdBadge.textContent = Math.ceil(state.timeCooldown);
        } else {
          timeCdBadge.classList.add("hidden");
        }
      }
    }

    const gravDir = state.gravityDir || "down";
    const arrows = { down: "&#8595;", up: "&#8593;", left: "&#8592;", right: "&#8594;" };
    const gravBadge = this._el("hud-gravity-badge");
    if (gravBadge) {
      gravBadge.className = `gravity-badge ${gravDir}`;
      gravBadge.innerHTML = `${arrows[gravDir] || "&#8595;"} ${gravDir.toUpperCase()}`;
    }

    const gravBtn = this._el("touch-gravity");
    const gravIcon = this._el("touch-gravity-icon");
    const gravLabel = this._el("touch-gravity-label");
    if (gravBtn) {
      gravBtn.classList.toggle("grav-up", gravDir === "up");
      gravBtn.classList.toggle("grav-left", gravDir === "left");
      gravBtn.classList.toggle("grav-right", gravDir === "right");
    }
    if (gravIcon) {
      gravIcon.innerHTML = arrows[gravDir] || "&#8595;";
    }
    if (gravLabel) {
      gravLabel.textContent = gravDir === "down" ? "GRAVITY" : gravDir.toUpperCase();
    }
  }
}

export const GameUI = new UIController();
