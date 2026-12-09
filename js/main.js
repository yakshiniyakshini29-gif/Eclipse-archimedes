/**
 * Phaser 3 ES Module Entry Point for Eclipse Archimedes.
 */
import { PHYSICS_CONFIG } from "./config/constants.js";
import { BootScene } from "./scenes/BootScene.js";
import { GameScene } from "./scenes/GameScene.js";
import { MenuBgScene } from "./scenes/MenuBgScene.js";
import { GameUI } from "./ui/UIController.js";
import { installGlobalErrorHandlers, reportError, setErrorReporter } from "./utils/errors.js";

function bootstrap() {
  installGlobalErrorHandlers();
  setErrorReporter(({ message, fatal }) => {
    GameUI.showError(message, { fatal });
  });

  if (typeof window.Phaser === "undefined") {
    reportError(
      "Bootstrap",
      new Error("Phaser library failed to load."),
      "Game engine (Phaser) failed to load. Please refresh the page.",
      { fatal: true }
    );
    return;
  }

  try {
    const config = {
      type: Phaser.AUTO,
      parent: "game-container",
      backgroundColor: "#0b0d18",
      scale: {
        mode: Phaser.Scale.RESIZE,
        autoCenter: Phaser.Scale.CENTER_BOTH,
        width: window.innerWidth,
        height: window.innerHeight,
      },
      render: {
        antialias: true,
        pixelArt: false,
        roundPixels: true,
      },
      physics: {
        default: "arcade",
        arcade: {
          gravity: { y: PHYSICS_CONFIG.GRAVITY_Y },
          debug: false,
        },
      },
      scene: [BootScene, MenuBgScene, GameScene],
    };

    const game = new Phaser.Game(config);
    window.EclipseGame = game;
    GameUI.init(game);
  } catch (err) {
    reportError("Bootstrap", err, "Failed to start Eclipse Archimedes. Please reload.", { fatal: true });
  }
}

window.addEventListener("DOMContentLoaded", bootstrap);
