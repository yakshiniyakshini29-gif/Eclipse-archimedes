/**
 * Dedicated Boot / Asset Preloading Scene for Eclipse Archimedes.
 * Preloads external & procedural textures, registers animations, validates assets, then starts MenuBgScene.
 */
import { AssetLoader } from "../assets/AssetLoader.js";
import { SCENE_KEYS } from "../config/constants.js";
import { reportError } from "../utils/errors.js";

export class BootScene extends Phaser.Scene {
  constructor() {
    super({ key: SCENE_KEYS.BOOT });
  }

  preload() {
    const w = this.scale.width;
    const h = this.scale.height;

    this.barBg = this.add.rectangle(w / 2, h / 2, 220, 8, 0x1e2440).setOrigin(0.5);
    this.barFill = this.add.rectangle(w / 2 - 108, h / 2, 4, 4, 0xf5c351).setOrigin(0, 0.5);

    this.loadErrors = AssetLoader.queuePreload(this, {
      onProgress: (val) => {
        if (this.barFill) {
          this.barFill.width = Math.max(4, Math.floor(216 * val));
        }
      },
    });
  }

  create() {
    try {
      if (this.loadErrors && this.loadErrors.length > 0) {
        reportError(
          "BootScene.preload",
          this.loadErrors[0],
          "Some game assets failed to load. Attempting fallback startup."
        );
      }
      AssetLoader.ensureAssets(this);
      if (this.barFill) this.barFill.width = 216;
      this.scene.start(SCENE_KEYS.MENU_BG);
    } catch (err) {
      reportError(
        "BootScene.create",
        err,
        "Failed to initialize temple assets. Please reload the page.",
        { fatal: true }
      );
    }
  }
}
