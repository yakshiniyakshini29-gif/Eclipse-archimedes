/**
 * UI, Screens, Settings, and Multi-Touch Controls Controller for Eclipse Archimedes.
 */
(function (global) {
  global.GameInput = {
    left: false,
    right: false,
    jump: false,
  };

  function formatTime(sec) {
    const s = Math.max(0, Math.floor(sec || 0));
    const m = Math.floor(s / 60);
    const rem = s % 60;
    return `${String(m).padStart(2, "0")}:${String(rem).padStart(2, "0")}`;
  }

  class UIController {
    constructor() {
      this.game = null;
      this.currentLevelId = 1;
      this.returnScreenFromSettings = "screen-menu";
      this.toastTimer = null;
      this.resetArmed = false;
      this.resetTimer = null;
      this.orientDismissed = false;
      this.pointerMap = new Map(); // pointerId -> action
    }

    init(phaserGame) {
      this.game = phaserGame;
      this._bindButtons();
      this._bindTouchControls();
      this._bindSettings();
      this._bindOrientationHint();
      this._refreshMenuStats();
      this._refreshAudioUI();
      this.showScreen("screen-menu");
    }

    _el(id) {
      return document.getElementById(id);
    }

    _activeGameScene() {
      if (!this.game) return null;
      const sc = this.game.scene.getScene("GameScene");
      if (sc && this.game.scene.isActive("GameScene")) return sc;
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
      if (screenId === null) {
        hud.classList.remove("hidden");
      } else if (screenId === "screen-menu" || screenId === "screen-levels" || screenId === "screen-howto" || (screenId === "screen-settings" && this.returnScreenFromSettings === "screen-menu")) {
        hud.classList.add("hidden");
      }
    }

    _unlockAudio() {
      global.AudioEngine.init();
      global.AudioEngine.startMusic();
    }

    _bindButtons() {
      const click = (id, fn) => {
        const el = this._el(id);
        if (!el) return;
        el.addEventListener("click", () => {
          this._unlockAudio();
          global.AudioEngine.playClick();
          fn();
        });
      };

      // Main Menu
      click("btn-play", () => {
        this._renderLevelGrid();
        this.showScreen("screen-levels");
      });
      click("btn-how-to-play", () => this.showScreen("screen-howto"));
      click("btn-settings", () => {
        this.returnScreenFromSettings = "screen-menu";
        this.showScreen("screen-settings");
      });

      // Back buttons
      click("btn-levels-back", () => {
        this._refreshMenuStats();
        this.showScreen("screen-menu");
      });
      click("btn-howto-back", () => this.showScreen("screen-menu"));
      click("btn-settings-back", () => {
        this.showScreen(this.returnScreenFromSettings);
      });

      // HUD Buttons
      click("btn-hud-sound", () => {
        const nextMuted = !global.GameStorage.data.muted;
        global.GameStorage.setAudioSettings({ muted: nextMuted });
        global.AudioEngine.setMuted(nextMuted);
        this._refreshAudioUI();
      });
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
        const next = Math.min(10, this.currentLevelId + 1);
        this.startLevel(next);
      });
      click("btn-complete-replay", () => this.startLevel(this.currentLevelId));
      click("btn-complete-levels", () => this.exitToMenu("screen-levels"));

      // Victory
      click("btn-victory-levels", () => this.exitToMenu("screen-levels"));
      click("btn-victory-menu", () => this.exitToMenu("screen-menu"));
    }

    _bindTouchControls() {
      const bindHold = (btnId, prop) => {
        const btn = this._el(btnId);
        if (!btn) return;

        const release = (e) => {
          if (this.pointerMap.get(e.pointerId) === prop) {
            this.pointerMap.delete(e.pointerId);
          }
          // Recompute whether any active pointer is holding this action
          let stillHeld = false;
          for (const val of this.pointerMap.values()) {
            if (val === prop) {
              stillHeld = true;
              break;
            }
          }
          global.GameInput[prop] = stillHeld;
          btn.classList.toggle("pressed", stillHeld);
        };

        btn.addEventListener("pointerdown", (e) => {
          e.preventDefault();
          this._unlockAudio();
          try {
            btn.setPointerCapture(e.pointerId);
          } catch (_) {}
          this.pointerMap.set(e.pointerId, prop);
          global.GameInput[prop] = true;
          btn.classList.add("pressed");
        });

        btn.addEventListener("pointerup", release);
        btn.addEventListener("pointercancel", release);
      };

      const bindTap = (btnId, handler) => {
        const btn = this._el(btnId);
        if (!btn) return;
        btn.addEventListener("pointerdown", (e) => {
          e.preventDefault();
          this._unlockAudio();
          btn.classList.add("pressed");
          handler();
        });
        const clear = () => btn.classList.remove("pressed");
        btn.addEventListener("pointerup", clear);
        btn.addEventListener("pointercancel", clear);
        btn.addEventListener("pointerleave", clear);
      };

      bindHold("touch-left", "left");
      bindHold("touch-right", "right");
      bindHold("touch-jump", "jump");

      bindTap("touch-interact", () => {
        const sc = this._activeGameScene();
        if (sc) sc.triggerInteract();
      });
      bindTap("touch-mode", () => {
        const sc = this._activeGameScene();
        if (sc) sc.toggleBaseMode();
      });
      bindTap("touch-eclipse", () => {
        const sc = this._activeGameScene();
        if (sc) sc.triggerEclipse();
      });

      // Prevent stray context menus or pinch zoom gestures
      document.addEventListener("contextmenu", (e) => e.preventDefault());
    }

    _bindSettings() {
      const musicSlider = this._el("slider-music");
      const sfxSlider = this._el("slider-sfx");
      const muteBtn = this._el("btn-settings-mute");
      const resetBtn = this._el("btn-reset-progress");

      musicSlider.addEventListener("input", () => {
        this._unlockAudio();
        const v = Number(musicSlider.value) / 100;
        global.AudioEngine.setMusicVolume(v);
        global.GameStorage.setAudioSettings({ musicVolume: v });
        this._el("lbl-music-vol").textContent = `${musicSlider.value}%`;
      });

      sfxSlider.addEventListener("input", () => {
        this._unlockAudio();
        const v = Number(sfxSlider.value) / 100;
        global.AudioEngine.setSfxVolume(v);
        global.GameStorage.setAudioSettings({ sfxVolume: v });
        this._el("lbl-sfx-vol").textContent = `${sfxSlider.value}%`;
      });

      muteBtn.addEventListener("click", () => {
        this._unlockAudio();
        const nextMuted = !global.GameStorage.data.muted;
        global.GameStorage.setAudioSettings({ muted: nextMuted });
        global.AudioEngine.setMuted(nextMuted);
        this._refreshAudioUI();
        global.AudioEngine.playClick();
      });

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
        global.GameStorage.resetProgress();
        this._refreshMenuStats();
        this._renderLevelGrid();
        global.AudioEngine.playDoor();
      });
    }

    _bindOrientationHint() {
      const hint = this._el("orientation-hint");
      const btn = this._el("btn-dismiss-orient");
      const check = () => {
        const isNarrowPortrait = window.innerHeight > window.innerWidth && window.innerWidth < 700;
        if (isNarrowPortrait && !this.orientDismissed) {
          hint.classList.remove("hidden");
        } else {
          hint.classList.add("hidden");
        }
      };
      btn.addEventListener("click", () => {
        this.orientDismissed = true;
        hint.classList.add("hidden");
      });
      window.addEventListener("resize", check);
      check();
    }

    _refreshAudioUI() {
      const d = global.GameStorage.data;
      const mPct = Math.round(d.musicVolume * 100);
      const sPct = Math.round(d.sfxVolume * 100);
      this._el("slider-music").value = mPct;
      this._el("lbl-music-vol").textContent = `${mPct}%`;
      this._el("slider-sfx").value = sPct;
      this._el("lbl-sfx-vol").textContent = `${sPct}%`;
      this._el("btn-settings-mute").textContent = d.muted ? "Sound MUTED" : "Sound ON";
      this._el("btn-hud-sound").innerHTML = d.muted ? "&#128263;" : "&#128266;";
    }

    _refreshMenuStats() {
      this._el("menu-total-crystals").textContent = global.GameStorage.getTotalCrystals();
      this._el("menu-unlocked-count").textContent = global.GameStorage.data.unlockedLevel || 1;
    }

    _renderLevelGrid() {
      const grid = this._el("levels-grid");
      grid.innerHTML = "";
      this._el("levels-total-crystals").textContent = global.GameStorage.getTotalCrystals();

      global.GAME_LEVELS.forEach((lvl) => {
        const unlocked = global.GameStorage.isUnlocked(lvl.id);
        const crystals = global.GameStorage.getLevelCrystals(lvl.id);
        const best = global.GameStorage.getBestTime(lvl.id);

        const card = document.createElement("button");
        card.className = `level-tile ${unlocked ? "" : "locked"}`;
        card.disabled = !unlocked;

        let crystalHtml = "";
        for (let i = 0; i < 3; i++) {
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
            global.AudioEngine.playClick();
            this.startLevel(lvl.id);
          });
        }
        grid.appendChild(card);
      });
    }

    _clearInputs() {
      this.pointerMap.clear();
      global.GameInput.left = false;
      global.GameInput.right = false;
      global.GameInput.jump = false;
      document.querySelectorAll(".touch-btn").forEach((b) => b.classList.remove("pressed"));
    }

    startLevel(levelId) {
      this.currentLevelId = levelId;
      this._clearInputs();
      this.showScreen(null);

      if (this.game.scene.isActive("MenuBgScene")) {
        this.game.scene.stop("MenuBgScene");
      }
      if (this.game.scene.isActive("GameScene")) {
        this.game.scene.stop("GameScene");
      }
      this.game.scene.start("GameScene", { levelId });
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
        this._clearInputs();
        this._el("pause-level-title").textContent = `${sc.levelId}. ${sc.levelData.name}`;
        this.showScreen("screen-pause");
      }
    }

    resumeLevel() {
      const sc = this._activeGameScene();
      if (sc) sc.setPausedState(false);
      this.showScreen(null);
    }

    exitToMenu(targetScreen) {
      this._clearInputs();
      if (this.game.scene.isActive("GameScene")) {
        this.game.scene.stop("GameScene");
      }
      if (!this.game.scene.isActive("MenuBgScene")) {
        this.game.scene.start("MenuBgScene");
      }
      global.AudioEngine.setMood("menu");
      this._refreshMenuStats();
      if (targetScreen === "screen-levels") {
        this._renderLevelGrid();
      }
      this.showScreen(targetScreen);
    }

    showGameOver() {
      this._clearInputs();
      this.showScreen("screen-gameover");
    }

    showLevelComplete(levelData, crystals, elapsedSec) {
      this._clearInputs();
      this._el("complete-level-name").textContent = `${levelData.id}. ${levelData.name}`;
      this._el("complete-crystal-count").textContent = `${crystals} / 3`;
      this._el("complete-time").textContent = formatTime(elapsedSec);
      const best = global.GameStorage.getBestTime(levelData.id);
      this._el("complete-best-time").textContent = formatTime(best !== undefined ? best : elapsedSec);

      const icons = document.querySelectorAll("#complete-crystals .big-crystal");
      icons.forEach((ic, idx) => {
        ic.classList.toggle("lit", idx < crystals);
      });
      this.showScreen("screen-complete");
    }

    showVictory() {
      this._clearInputs();
      this._el("victory-total-crystals").textContent = `${global.GameStorage.getTotalCrystals()} / 30`;
      this.showScreen("screen-victory");
    }

    showToast(text, durationMs = 3000) {
      const el = this._el("hud-toast");
      el.textContent = text;
      el.classList.remove("hidden");
      clearTimeout(this.toastTimer);
      this.toastTimer = setTimeout(() => {
        el.classList.add("hidden");
      }, durationMs);
    }

    updateHUD(state) {
      // Hearts
      const heartEls = this._el("hud-hearts").children;
      for (let i = 0; i < heartEls.length; i++) {
        heartEls[i].classList.toggle("full", i < state.hearts);
      }

      // Crystals
      const dotEls = this._el("hud-crystals").querySelectorAll(".crystal-dot");
      dotEls.forEach((d, idx) => d.classList.toggle("lit", idx < state.crystals));
      this._el("hud-crystal-text").textContent = `${state.crystals}/3`;

      // Level & Timer
      this._el("hud-level-name").textContent = `${state.levelId}. ${state.levelName}`;
      this._el("hud-timer").textContent = formatTime(state.elapsedSec);

      // Mode & Energy
      const badge = this._el("hud-mode-badge");
      badge.className = `mode-badge ${state.mode}`;
      badge.textContent = state.mode.toUpperCase();
      this._el("hud-energy-fill").style.width = `${Math.max(0, Math.min(100, state.energy))}%`;

      // Mode Touch Button
      const modeBtn = this._el("touch-mode");
      modeBtn.classList.toggle("sun-state", state.baseMode === "sun");
      modeBtn.classList.toggle("moon-state", state.baseMode === "moon");
      this._el("touch-mode-icon").innerHTML = state.baseMode === "sun" ? "&#9728;" : "&#9790;";
      this._el("touch-mode-label").textContent = state.baseMode.toUpperCase();

      // Eclipse Button State & Cooldown
      const ecBtn = this._el("touch-eclipse");
      const cdBadge = this._el("eclipse-cd-badge");
      ecBtn.classList.toggle("active-eclipse", state.eclipseActive);
      const onCd = state.cooldown > 0;
      ecBtn.classList.toggle("on-cooldown", onCd || state.energy < 25);
      if (onCd) {
        cdBadge.classList.remove("hidden");
        cdBadge.textContent = Math.ceil(state.cooldown);
      } else {
        cdBadge.classList.add("hidden");
      }
    }
  }

  global.GameUI = new UIController();
})(window);
