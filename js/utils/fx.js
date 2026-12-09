/**
 * Visual particle & burst effects helpers.
 */
import { TEXTURE_KEYS } from "../config/constants.js";

export function spawnBurst(scene, x, y, color, count) {
  if (!scene || !scene.add || !scene.tweens) return;
  for (let i = 0; i < count; i++) {
    const p = scene.add.image(x, y, TEXTURE_KEYS.PARTICLE_GLOW).setTint(color).setScale(0.75).setDepth(22);
    const angle = Phaser.Math.FloatBetween(0, Math.PI * 2);
    const dist = Phaser.Math.FloatBetween(24, 72);
    scene.tweens.add({
      targets: p,
      x: x + Math.cos(angle) * dist,
      y: y + Math.sin(angle) * dist,
      alpha: 0,
      scale: 0.1,
      duration: Phaser.Math.Between(320, 600),
      onComplete: () => p.destroy(),
    });
  }
}
