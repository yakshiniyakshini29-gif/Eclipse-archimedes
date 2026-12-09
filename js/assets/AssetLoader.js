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

    if (!anims.exists(ANIM_KEYS.IDLE)) {
      anims.create({
        key: ANIM_KEYS.IDLE,
        frames: anims.generateFrameNumbers(TEXTURE_KEYS.PLAYER, { start: 0, end: 1 }),
        frameRate: 3,
        repeat: -1,
      });
    }
    if (!anims.exists(ANIM_KEYS.RUN)) {
      anims.create({
        key: ANIM_KEYS.RUN,
        frames: anims.generateFrameNumbers(TEXTURE_KEYS.PLAYER, { start: 2, end: 5 }),
        frameRate: 10,
        repeat: -1,
      });
    }
    if (!anims.exists(ANIM_KEYS.JUMP)) {
      anims.create({
        key: ANIM_KEYS.JUMP,
        frames: [{ key: TEXTURE_KEYS.PLAYER, frame: 6 }],
        frameRate: 1,
      });
    }
    if (!anims.exists(ANIM_KEYS.INTERACT)) {
      anims.create({
        key: ANIM_KEYS.INTERACT,
        frames: [{ key: TEXTURE_KEYS.PLAYER, frame: 7 }],
        frameRate: 1,
      });
    }
  },

  isReady() {
    return assetsInitialized;
  },
};
