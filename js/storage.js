/**
 * Persistent Save Storage for Eclipse Archimedes using localStorage.
 */
(function (global) {
  const STORAGE_KEY = "eclipse_archimedes_save_v1";

  const DEFAULT_DATA = {
    unlockedLevel: 1,
    levelCrystals: {}, // { "1": 3, "2": 2, ... }
    levelBestTime: {}, // { "1": 42.5, ... } in seconds
    musicVolume: 0.7,
    sfxVolume: 0.85,
    muted: false,
  };

  function cloneDefault() {
    return JSON.parse(JSON.stringify(DEFAULT_DATA));
  }

  const Storage = {
    data: cloneDefault(),

    load() {
      try {
        const raw = global.localStorage.getItem(STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          this.data = Object.assign(cloneDefault(), parsed);
          if (!this.data.levelCrystals || typeof this.data.levelCrystals !== "object") {
            this.data.levelCrystals = {};
          }
          if (!this.data.levelBestTime || typeof this.data.levelBestTime !== "object") {
            this.data.levelBestTime = {};
          }
        }
      } catch (e) {
        this.data = cloneDefault();
      }
      return this.data;
    },

    save() {
      try {
        global.localStorage.setItem(STORAGE_KEY, JSON.stringify(this.data));
      } catch (e) {
        // Ignore storage quota or private browsing failures gracefully
      }
    },

    resetProgress() {
      const musicVolume = this.data.musicVolume;
      const sfxVolume = this.data.sfxVolume;
      const muted = this.data.muted;
      this.data = cloneDefault();
      this.data.musicVolume = musicVolume;
      this.data.sfxVolume = sfxVolume;
      this.data.muted = muted;
      this.save();
    },

    recordLevelComplete(levelId, crystalCount, elapsedSec) {
      const key = String(levelId);
      const prevCrystals = this.data.levelCrystals[key] || 0;
      if (crystalCount > prevCrystals) {
        this.data.levelCrystals[key] = crystalCount;
      }
      const prevBest = this.data.levelBestTime[key];
      if (prevBest === undefined || elapsedSec < prevBest) {
        this.data.levelBestTime[key] = Math.round(elapsedSec * 10) / 10;
      }
      if (levelId >= this.data.unlockedLevel && levelId < 10) {
        this.data.unlockedLevel = levelId + 1;
      }
      this.save();
    },

    getTotalCrystals() {
      let total = 0;
      for (let i = 1; i <= 10; i++) {
        total += this.data.levelCrystals[String(i)] || 0;
      }
      return total;
    },

    getLevelCrystals(levelId) {
      return this.data.levelCrystals[String(levelId)] || 0;
    },

    getBestTime(levelId) {
      return this.data.levelBestTime[String(levelId)];
    },

    isUnlocked(levelId) {
      return levelId <= (this.data.unlockedLevel || 1);
    },

    setAudioSettings({ musicVolume, sfxVolume, muted }) {
      if (typeof musicVolume === "number") this.data.musicVolume = Math.max(0, Math.min(1, musicVolume));
      if (typeof sfxVolume === "number") this.data.sfxVolume = Math.max(0, Math.min(1, sfxVolume));
      if (typeof muted === "boolean") this.data.muted = muted;
      this.save();
    },
  };

  Storage.load();
  global.GameStorage = Storage;
})(window);
