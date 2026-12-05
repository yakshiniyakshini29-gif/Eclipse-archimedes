/**
 * Phaser 3 Application Entry Point for Eclipse Archimedes.
 */
(function (global) {
  window.addEventListener("DOMContentLoaded", () => {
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
          gravity: { y: 1050 },
          debug: false,
        },
      },
      scene: [global.MenuBgScene, global.GameScene],
    };

    const game = new Phaser.Game(config);
    global.EclipseGame = game;
    global.GameUI.init(game);
  });
})(window);
