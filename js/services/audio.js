/**
 * Procedural Web Audio API Sound Effects & Fantasy Adventure Music Engine.
 * Supports independent Music and SFX volume controls and mobile touch unlock.
 */
import { reportError } from "../utils/errors.js";
import { clamp } from "../utils/math.js";
import { GameStorage } from "./storage.js";

const SCALES = Object.freeze({
  sun: [293.66, 329.63, 349.23, 440.0, 493.88, 587.33, 440.0, 349.23],
  moon: [220.0, 261.63, 329.63, 392.0, 440.0, 523.25, 392.0, 293.66],
  eclipse: [293.66, 349.23, 440.0, 523.25, 659.25, 587.33, 440.0, 392.0],
});

const BASS_ROOTS = [146.83, 146.83, 130.81, 130.81, 110.0, 110.0, 130.81, 146.83];

class SoundEngine {
  constructor() {
    this.ctx = null;
    this.musicGain = null;
    this.sfxGain = null;
    this.musicTimer = null;
    this.musicStep = 0;
    this.musicPlaying = false;
    this.currentMood = "menu"; // "menu" | "sun" | "moon" | "eclipse"
    this.musicVol = GameStorage.data.musicVolume;
    this.sfxVol = GameStorage.data.sfxVolume;
    this.muted = GameStorage.data.muted;
    this.audioErrorLogged = false;
  }

  init() {
    if (this.ctx) {
      if (this.ctx.state === "suspended") {
        this.ctx.resume().catch((err) => {
          if (!this.audioErrorLogged) {
            this.audioErrorLogged = true;
            reportError("Audio.resume", err, "", { silent: true });
          }
        });
      }
      return true;
    }

    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return false;

    try {
      this.ctx = new AudioCtx();
      this.musicGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();
      this.musicGain.connect(this.ctx.destination);
      this.sfxGain.connect(this.ctx.destination);
      this.applyVolumes();
      if (this.ctx.state === "suspended") {
        this.ctx.resume().catch(() => {});
      }
      return true;
    } catch (err) {
      if (!this.audioErrorLogged) {
        this.audioErrorLogged = true;
        reportError("Audio.init", err, "", { silent: true });
      }
      this.ctx = null;
      return false;
    }
  }

  applyVolumes() {
    if (!this.ctx || !this.musicGain || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const m = this.muted ? 0 : this.musicVol * 0.28;
    const s = this.muted ? 0 : this.sfxVol * 0.55;
    this.musicGain.gain.setTargetAtTime(m, now, 0.04);
    this.sfxGain.gain.setTargetAtTime(s, now, 0.02);
  }

  setMusicVolume(val) {
    this.musicVol = clamp(val, 0, 1);
    this.applyVolumes();
  }

  setSfxVolume(val) {
    this.sfxVol = clamp(val, 0, 1);
    this.applyVolumes();
  }

  setMuted(muted) {
    this.muted = !!muted;
    this.applyVolumes();
  }

  setMood(mood) {
    this.currentMood = mood || "sun";
  }

  startMusic() {
    if (!this.init()) return;
    if (this.musicPlaying) return;
    this.musicPlaying = true;
    this.musicStep = 0;

    const tick = () => {
      if (!this.musicPlaying || !this.ctx) return;
      if (this.ctx.state === "running" && !this.muted && this.musicVol > 0.01) {
        const step = this.musicStep % 16;
        const scale = SCALES[this.currentMood] || SCALES.sun;

        const note = scale[step % scale.length];
        this.playMusicNote(note, step % 4 === 0 ? 0.45 : 0.25, "triangle", 0.22);

        if (step % 4 === 0) {
          const bass = BASS_ROOTS[(step / 4) % BASS_ROOTS.length];
          this.playMusicNote(bass, 0.9, "sine", 0.3);
        }
        if (this.currentMood === "eclipse" && step % 2 === 1) {
          this.playMusicNote(note * 1.5, 0.18, "sine", 0.12);
        }
      }
      this.musicStep++;
    };

    tick();
    this.musicTimer = setInterval(tick, 340);
  }

  stopMusic() {
    this.musicPlaying = false;
    if (this.musicTimer) {
      clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }

  playMusicNote(freq, duration, type, peakGain) {
    if (!this.ctx || !this.musicGain) return;
    try {
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.exponentialRampToValueAtTime(peakGain, now + 0.03);
      g.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      osc.connect(g);
      g.connect(this.musicGain);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    } catch (err) {
      reportError("Audio.playMusicNote", err, "", { silent: true });
    }
  }

  _tone(freqStart, freqEnd, duration, type = "sine", gainVal = 0.35, delay = 0) {
    if (!this.init() || this.muted || this.sfxVol <= 0.01 || !this.ctx || !this.sfxGain) return;
    try {
      const now = this.ctx.currentTime + delay;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freqStart, now);
      if (freqEnd !== freqStart) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);
      }
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(gainVal, now + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + duration + 0.03);
    } catch (err) {
      reportError("Audio.tone", err, "", { silent: true });
    }
  }

  playJump() {
    this._tone(240, 520, 0.16, "triangle", 0.32);
  }

  playCrystal(crystalType = "blue") {
    if (crystalType === "gold") {
      this._tone(587.33, 587.33, 0.12, "triangle", 0.34, 0);
      this._tone(783.99, 783.99, 0.12, "triangle", 0.34, 0.06);
      this._tone(987.77, 987.77, 0.14, "sine", 0.34, 0.12);
      this._tone(1174.66, 1567.98, 0.32, "sine", 0.38, 0.18);
    } else if (crystalType === "hidden") {
      this._tone(440.0, 523.25, 0.16, "sine", 0.3, 0);
      this._tone(659.25, 783.99, 0.18, "triangle", 0.3, 0.07);
      this._tone(1046.5, 1318.5, 0.28, "sine", 0.32, 0.14);
    } else {
      this._tone(587.33, 587.33, 0.12, "sine", 0.32, 0);
      this._tone(880.0, 880.0, 0.14, "sine", 0.32, 0.06);
      this._tone(1174.66, 1318.5, 0.25, "triangle", 0.36, 0.12);
    }
  }

  playModeSwitch(toMode) {
    if (toMode === "sun") {
      this._tone(392, 587.33, 0.18, "triangle", 0.32);
      this._tone(587.33, 783.99, 0.2, "sine", 0.22, 0.05);
    } else {
      this._tone(523.25, 392, 0.18, "sine", 0.3);
      this._tone(659.25, 523.25, 0.22, "triangle", 0.22, 0.06);
    }
  }

  playEclipse() {
    this._tone(196, 392, 0.45, "sawtooth", 0.2, 0);
    this._tone(293.66, 587.33, 0.45, "triangle", 0.32, 0.04);
    this._tone(440, 880, 0.5, "sine", 0.3, 0.08);
  }

  playDoor() {
    this._tone(130, 85, 0.28, "sawtooth", 0.22, 0);
    this._tone(195, 160, 0.24, "square", 0.12, 0.05);
  }

  playDoorOpen() {
    this._tone(160, 290, 0.26, "triangle", 0.26, 0);
    this._tone(320, 440, 0.22, "sine", 0.2, 0.06);
  }

  playDoorClose() {
    this._tone(240, 110, 0.26, "sawtooth", 0.2, 0);
    this._tone(160, 80, 0.22, "triangle", 0.16, 0.05);
  }

  playDoorLocked() {
    this._tone(165, 120, 0.1, "square", 0.18, 0);
    this._tone(130, 95, 0.12, "sawtooth", 0.18, 0.08);
  }

  playTimerTick(urgent = false) {
    this._tone(urgent ? 980 : 740, urgent ? 880 : 660, 0.055, "sine", urgent ? 0.22 : 0.14);
  }

  playPressurePlate(pressed) {
    if (pressed) {
      this._tone(260, 390, 0.12, "triangle", 0.26, 0);
      this._tone(520, 640, 0.08, "sine", 0.18, 0.04);
    } else {
      this._tone(340, 210, 0.12, "triangle", 0.2, 0);
    }
  }

  playLeverToggle(active) {
    this._tone(active ? 220 : 320, active ? 420 : 180, 0.15, "sawtooth", 0.18, 0);
    this._tone(active ? 523.25 : 293.66, active ? 659.25 : 220, 0.14, "triangle", 0.2, 0.05);
  }

  playEnergySwitch(mode) {
    const base = mode === "eclipse" ? 440 : mode === "moon" ? 392 : 493.88;
    this._tone(base, base * 1.5, 0.18, "sine", 0.28, 0);
    this._tone(base * 1.5, base * 2, 0.22, "triangle", 0.24, 0.06);
  }

  playSpikeWarn() {
    this._tone(680, 520, 0.09, "triangle", 0.16, 0);
  }

  playSpikeExtend() {
    this._tone(180, 420, 0.11, "sawtooth", 0.2, 0);
    this._tone(540, 320, 0.08, "square", 0.1, 0.03);
  }

  playSpikeRetract() {
    this._tone(320, 140, 0.1, "triangle", 0.14, 0);
  }

  playBladeHit() {
    this._tone(340, 110, 0.16, "sawtooth", 0.3, 0);
    this._tone(620, 210, 0.14, "square", 0.16, 0.03);
  }

  playLaserActivate() {
    this._tone(360, 880, 0.16, "sawtooth", 0.24, 0);
    this._tone(720, 1140, 0.14, "sine", 0.18, 0.05);
  }

  playLaserRedirect() {
    this._tone(780, 1280, 0.1, "triangle", 0.24, 0);
  }

  playLaserReceiver() {
    this._tone(540, 1080, 0.18, "sine", 0.26, 0);
    this._tone(810, 1320, 0.16, "triangle", 0.2, 0.06);
  }

  playLaserHit() {
    this._tone(640, 110, 0.22, "sawtooth", 0.38, 0);
    this._tone(320, 90, 0.18, "square", 0.26, 0.03);
  }

  playEnemyAlert() {
    this._tone(520, 740, 0.09, "triangle", 0.2, 0);
  }

  playEnemyCharge() {
    this._tone(300, 620, 0.18, "sine", 0.18, 0);
  }

  playEnemyFire() {
    this._tone(780, 260, 0.15, "sawtooth", 0.26, 0);
  }

  playEnemyStun() {
    this._tone(420, 180, 0.12, "triangle", 0.26, 0);
    this._tone(660, 880, 0.1, "sine", 0.2, 0.04);
  }

  playEnemyHit() {
    this._tone(240, 85, 0.22, "sawtooth", 0.36, 0);
    this._tone(160, 65, 0.18, "square", 0.22, 0.04);
  }

  playPuzzleSolved() {
    this._tone(440, 440, 0.14, "triangle", 0.3, 0);
    this._tone(554.37, 554.37, 0.14, "triangle", 0.3, 0.08);
    this._tone(659.25, 659.25, 0.25, "sine", 0.34, 0.16);
  }

  playCheckpoint() {
    this._tone(440, 659.25, 0.22, "sine", 0.28, 0);
    this._tone(659.25, 880, 0.28, "triangle", 0.28, 0.08);
  }

  playHurt() {
    this._tone(190, 75, 0.22, "sawtooth", 0.35, 0);
    this._tone(140, 55, 0.25, "square", 0.2, 0.04);
  }

  playLevelComplete() {
    const notes = [440, 554.37, 659.25, 880, 1108.73];
    notes.forEach((n, idx) => {
      this._tone(n, n, 0.26, "triangle", 0.34, idx * 0.09);
    });
  }

  playVictory() {
    const fanfare = [392, 493.88, 587.33, 783.99, 659.25, 783.99, 987.77, 1174.66];
    fanfare.forEach((n, idx) => {
      this._tone(n, n, 0.34, idx % 2 === 0 ? "triangle" : "sine", 0.36, idx * 0.11);
    });
  }

  playClick() {
    this._tone(620, 780, 0.06, "sine", 0.2);
  }

  playGravityShift(dir) {
    if (dir === "up") {
      this._tone(260, 660, 0.24, "sine", 0.3, 0);
      this._tone(440, 880, 0.22, "triangle", 0.22, 0.04);
    } else if (dir === "left" || dir === "right") {
      this._tone(330, 523.25, 0.2, "triangle", 0.28, 0);
      this._tone(493.88, 659.25, 0.2, "sine", 0.2, 0.04);
    } else {
      this._tone(587.33, 293.66, 0.22, "triangle", 0.28, 0);
    }
  }

  playTimeSlowStart() {
    this._tone(880, 260, 0.36, "sine", 0.3, 0);
    this._tone(659.25, 220, 0.34, "triangle", 0.22, 0.04);
    this._tone(1174.66, 587.33, 0.28, "sine", 0.16, 0.08);
  }

  playTimeSlowEnd() {
    this._tone(260, 740, 0.24, "triangle", 0.28, 0);
    this._tone(392, 987.77, 0.24, "sine", 0.22, 0.05);
  }
}

export const AudioEngine = new SoundEngine();
