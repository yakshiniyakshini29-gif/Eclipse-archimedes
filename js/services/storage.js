/**
 * Persistent Save Storage Service for Eclipse Archimedes using localStorage.
 */
import {
  CRYSTALS_PER_LEVEL,
  DEFAULT_AUDIO_SETTINGS,
  STORAGE_KEY,
  TOTAL_LEVELS,
} from "../config/constants.js";
import { reportError } from "../utils/errors.js";
import { clamp } from "../utils/math.js";

function createDefaultData() {
  return {
    unlockedLevel: 1,
    lastPlayedLevel: 1,
    levelCrystals: {},
    levelBestTime: {},
    musicVolume: DEFAULT_AUDIO_SETTINGS.MUSIC_VOLUME,
    sfxVolume: DEFAULT_AUDIO_SETTINGS.SFX_VOLUME,
    muted: DEFAULT_AUDIO_SETTINGS.MUTED,
  };
}

function sanitizeSaveData(raw) {
  const base = createDefaultData();
  if (!raw || typeof raw !== "object") return base;

  const unlocked = Number(raw.unlockedLevel);
  base.unlockedLevel = Number.isFinite(unlocked) ? clamp(Math.floor(unlocked), 1, TOTAL_LEVELS) : 1;

  const lastPlayed = Number(raw.lastPlayedLevel);
  base.lastPlayedLevel = Number.isFinite(lastPlayed)
    ? clamp(Math.floor(lastPlayed), 1, base.unlockedLevel)
    : base.unlockedLevel;

  if (raw.levelCrystals && typeof raw.levelCrystals === "object") {
    for (let i = 1; i <= TOTAL_LEVELS; i++) {
      const key = String(i);
      const count = Number(raw.levelCrystals[key]);
      if (Number.isFinite(count) && count > 0) {
        base.levelCrystals[key] = clamp(Math.floor(count), 0, CRYSTALS_PER_LEVEL);
      }
    }
  }

  if (raw.levelBestTime && typeof raw.levelBestTime === "object") {
    for (let i = 1; i <= TOTAL_LEVELS; i++) {
      const key = String(i);
      const time = Number(raw.levelBestTime[key]);
      if (Number.isFinite(time) && time >= 0) {
        base.levelBestTime[key] = Math.round(time * 10) / 10;
      }
    }
  }

  if (typeof raw.musicVolume === "number") {
    base.musicVolume = clamp(raw.musicVolume, 0, 1);
  }
  if (typeof raw.sfxVolume === "number") {
    base.sfxVolume = clamp(raw.sfxVolume, 0, 1);
  }
  if (typeof raw.muted === "boolean") {
    base.muted = raw.muted;
  }

  return base;
}

class StorageService {
  constructor() {
    this.data = createDefaultData();
    this.storageAvailable = true;
    this.load();
  }

  load() {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        this.data = sanitizeSaveData(JSON.parse(raw));
      } else {
        this.data = createDefaultData();
      }
      this.storageAvailable = true;
    } catch (err) {
      this.storageAvailable = false;
      this.data = createDefaultData();
      reportError("Storage.load", err, "", { silent: true });
    }
    return this.data;
  }

  save() {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(this.data));
      this.storageAvailable = true;
      return true;
    } catch (err) {
      this.storageAvailable = false;
      reportError("Storage.save", err, "", { silent: true });
      return false;
    }
  }

  resetProgress() {
    const { musicVolume, sfxVolume, muted } = this.data;
    this.data = createDefaultData();
    this.data.musicVolume = musicVolume;
    this.data.sfxVolume = sfxVolume;
    this.data.muted = muted;
    this.save();
  }

  recordLevelComplete(levelId, crystalCount, elapsedSec) {
    const id = clamp(Math.floor(Number(levelId) || 1), 1, TOTAL_LEVELS);
    const key = String(id);
    const validCrystals = clamp(Math.floor(Number(crystalCount) || 0), 0, CRYSTALS_PER_LEVEL);
    const validElapsed = Math.max(0, Number(elapsedSec) || 0);

    const prevCrystals = this.data.levelCrystals[key] || 0;
    if (validCrystals > prevCrystals) {
      this.data.levelCrystals[key] = validCrystals;
    }

    const prevBest = this.data.levelBestTime[key];
    if (prevBest === undefined || validElapsed < prevBest) {
      this.data.levelBestTime[key] = Math.round(validElapsed * 10) / 10;
    }

    if (id >= this.data.unlockedLevel && id < TOTAL_LEVELS) {
      this.data.unlockedLevel = id + 1;
    }
    this.data.lastPlayedLevel = clamp(id < TOTAL_LEVELS ? id + 1 : id, 1, this.data.unlockedLevel);
    this.save();
  }

  setLastPlayedLevel(levelId) {
    const id = clamp(Math.floor(Number(levelId) || 1), 1, this.data.unlockedLevel || 1);
    this.data.lastPlayedLevel = id;
    this.save();
  }

  getContinueLevel() {
    const unlocked = this.data.unlockedLevel || 1;
    return clamp(Math.floor(Number(this.data.lastPlayedLevel) || unlocked), 1, unlocked);
  }

  hasSavedProgress() {
    return (
      (this.data.unlockedLevel || 1) > 1 ||
      (this.data.lastPlayedLevel || 1) > 1 ||
      this.getTotalCrystals() > 0 ||
      Object.keys(this.data.levelBestTime || {}).length > 0
    );
  }

  getTotalCrystals() {
    let total = 0;
    for (let i = 1; i <= TOTAL_LEVELS; i++) {
      total += this.data.levelCrystals[String(i)] || 0;
    }
    return total;
  }

  getLevelCrystals(levelId) {
    return this.data.levelCrystals[String(levelId)] || 0;
  }

  getBestTime(levelId) {
    return this.data.levelBestTime[String(levelId)];
  }

  isUnlocked(levelId) {
    return levelId <= (this.data.unlockedLevel || 1);
  }

  setAudioSettings({ musicVolume, sfxVolume, muted }) {
    if (typeof musicVolume === "number") this.data.musicVolume = clamp(musicVolume, 0, 1);
    if (typeof sfxVolume === "number") this.data.sfxVolume = clamp(sfxVolume, 0, 1);
    if (typeof muted === "boolean") this.data.muted = muted;
    this.save();
  }
}

export const GameStorage = new StorageService();
