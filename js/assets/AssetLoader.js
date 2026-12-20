/**
 * Centralized Asset Loader & Manifest Manager for Eclipse Archimedes.
 * Handles Phaser preload queue, procedural texture generation, verification, and animation registration.
 */
import { ANIM_KEYS, TEXTURE_KEYS } from "../config/constants.js";
import { GameError, reportError } from "../utils/errors.js";
import { TextureFactory } from "./TextureFactory.js";

export const ASSET_MANIFEST = Object.freeze({
  // Optional external file assets can be added here ({ type: "image"|"audio"|"spritesheet", key, url, ... })
  external: [],
  requiredTextures: Object.values(TEXTURE_KEYS),
});

let assetsInitialized = false;

export const AssetLoader = {
  /**
   * Queues external assets into Phaser's Loader during a scene's preload() phase.
   */
  queuePreload(scene, { onProgress, onError } = {}) {
    if (!scene || !scene.load) {
      throw new GameError("Scene loader unavailable during preload.", {
        code: "LOADER_MISSING",
        context: "AssetLoader.queuePreload",
      });
    }

    const failedAssets = [];

    if (typeof onProgress === "function") {
      scene.load.on("progress", onProgress);
    }

    scene.load.on("loaderror", (file) => {
      const err = new GameError(`Failed to load asset "${file.key}" (${file.url})`, {
        code: "ASSET_LOAD_ERROR",
        context: "AssetLoader.loaderror",
      });
      failedAssets.push(err);
      reportError("AssetLoader", err, `Could not load asset: ${file.key}`);
      if (typeof onError === "function") onError(err, file);
    });

    ASSET_MANIFEST.external.forEach((entry) => {
      if (entry.type === "image") {
        scene.load.image(entry.key, entry.url);
      } else if (entry.type === "spritesheet") {
        scene.load.spritesheet(entry.key, entry.url, entry.frameConfig);
      } else if (entry.type === "audio") {
        scene.load.audio(entry.key, entry.url);
      }
    });

    return failedAssets;
  },

  /**
   * Generates procedural textures, registers shared animations, and verifies every required key.
   */
  ensureAssets(scene) {
    if (!scene) {
      throw new GameError("Cannot initialize assets without a scene.", {
        code: "ASSET_SCENE_MISSING",
        context: "AssetLoader.ensureAssets",
      });
    }

    TextureFactory.generateAll(scene);
    this.verifyRequiredTextures(scene);
    this.registerAnimations(scene);
    assetsInitialized = true;
  },

  verifyRequiredTextures(scene) {
    const missing = ASSET_MANIFEST.requiredTextures.filter((key) => !scene.textures.exists(key));
    if (missing.length > 0) {
      throw new GameError(`Missing required textures: ${missing.join(", ")}`, {
        code: "TEXTURE_VERIFICATION_FAILED",
        context: "AssetLoader.verifyRequiredTextures",
      });
    }
  },

  registerAnimations(scene) {
    const anims = scene.anims;
    if (!anims) return;

    const specs = [
      { key: ANIM_KEYS.IDLE, start: 0, end: 3, frameRate: 4, repeat: -1 },
      { key: ANIM_KEYS.WALK, start: 4, end: 7, frameRate: 8, repeat: -1 },
      { key: ANIM_KEYS.RUN, start: 8, end: 13, frameRate: 13, repeat: -1 },
      { key: ANIM_KEYS.JUMP, start: 14, end: 15, frameRate: 10, repeat: 0 },
      { key: ANIM_KEYS.FALL, start: 16, end: 17, frameRate: 8, repeat: -1 },
      { key: ANIM_KEYS.LAND, start: 18, end: 19, frameRate: 14, repeat: 0 },
      { key: ANIM_KEYS.INTERACT, start: 20, end: 22, frameRate: 12, repeat: 0 },
      { key: ANIM_KEYS.DEATH, start: 23, end: 26, frameRate: 8, repeat: 0 },
    ];

    specs.forEach(({ key, start, end, frameRate, repeat }) => {
      if (!anims.exists(key)) {
        anims.create({
          key,
          frames: anims.generateFrameNumbers(TEXTURE_KEYS.PLAYER, { start, end }),
          frameRate,
          repeat,
        });
      }
    });

    const enemySpecs = [
      { key: ANIM_KEYS.ENEMY_PATROL_MOVE, tex: TEXTURE_KEYS.ENEMY_PATROL, start: 0, end: 3, frameRate: 7 },
      { key: ANIM_KEYS.ENEMY_FLYER_IDLE, tex: TEXTURE_KEYS.ENEMY_FLYER, start: 0, end: 3, frameRate: 10 },
      { key: ANIM_KEYS.ENEMY_TURRET_IDLE, tex: TEXTURE_KEYS.ENEMY_TURRET, start: 0, end: 3, frameRate: 6 },
    ];

    enemySpecs.forEach(({ key, tex, start, end, frameRate }) => {
      if (!anims.exists(key) && scene.textures.exists(tex)) {
        anims.create({
          key,
          frames: anims.generateFrameNumbers(tex, { start, end }),
          frameRate,
          repeat: -1,
        });
      }
    });
  },

  isReady() {
    return assetsInitialized;
  },
};
