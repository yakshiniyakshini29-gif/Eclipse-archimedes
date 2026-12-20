/**
 * Collectible Crystal System for Eclipse Archimedes.
 * Manages Blue Energy Crystals, Rare Golden Crystals, and Hidden Crystals,
 * ambient bobbing/aura, Moon/proximity reveal, collection animation, and particle bursts.
 */
import { CRYSTAL_TYPES } from "../config/constants.js";
import { GameStorage } from "../services/storage.js";
import { spawnBurst } from "../utils/fx.js";

export const CrystalSystem = {
  buildCrystals(scene, levelId, crystalConfigs) {
    const savedMap = GameStorage.getLevelCrystalDetails(levelId);
    const list = [];

    (crystalConfigs || []).forEach((cr, idx) => {
      const typeKey = CRYSTAL_TYPES[cr.type] ? cr.type : "blue";
      const spec = CRYSTAL_TYPES[typeKey];
      const sp = scene.physics.add.sprite(cr.x, cr.y, spec.texture).setDepth(8);
      sp.body.setAllowGravity(false);
      sp.body.setSize(26, 30);

      const glow = scene.add
        .circle(cr.x, cr.y, typeKey === "gold" ? 22 : 17, spec.color, typeKey === "hidden" ? 0.06 : 0.18)
        .setDepth(7);

      sp._baseX = cr.x;
      sp._baseY = cr.y;
      sp._idx = idx;
      sp._type = typeKey;
      sp._spec = spec;
      sp._glow = glow;
      sp._collected = false;
      sp._previouslySaved = !!savedMap[String(idx)];

      if (typeKey === "hidden") {
        sp.setAlpha(0.24);
      } else if (sp._previouslySaved) {
        sp.setAlpha(0.75);
      }

      list.push(sp);
    });

    return list;
  },

  collect(scene, cr) {
    if (!cr || cr._collected) return null;
    cr._collected = true;
    if (cr.body) cr.body.enable = false;

    const spec = cr._spec || CRYSTAL_TYPES.blue;
    const isGold = cr._type === "gold";

    // Particle burst + expanding crystal ring
    spawnBurst(scene, cr.x, cr.y, spec.color, isGold ? 28 : 18);
    const ring = scene.add
      .circle(cr.x, cr.y, 10)
      .setStrokeStyle(2.5, spec.color, 0.95)
      .setDepth(21);
    scene.tweens.add({
      targets: ring,
      scale: isGold ? 3.8 : 2.8,
      alpha: 0,
      duration: 340,
      ease: "Cubic.easeOut",
      onComplete: () => ring.destroy(),
    });

    // Floating collection label popup
    const popup = scene.add
      .text(cr.x, cr.y - 12, `+1 ${spec.label}`, {
        fontSize: "11px",
        fontStyle: "bold",
        color: isGold ? "#ffe58f" : cr._type === "hidden" ? "#e8c8ff" : "#9ef3ff",
        stroke: "#0b0d18",
        strokeThickness: 3,
      })
      .setOrigin(0.5)
      .setDepth(24);
    scene.tweens.add({
      targets: popup,
      y: cr.y - 50,
      alpha: 0,
      duration: 750,
      ease: "Cubic.easeOut",
      onComplete: () => popup.destroy(),
    });

    if (cr._glow) {
      scene.tweens.add({
        targets: cr._glow,
        scale: 2.2,
        alpha: 0,
        duration: 280,
        onComplete: () => cr._glow && cr._glow.destroy(),
      });
    }

    // Crystal rise + spin + scale collection animation
    scene.tweens.add({
      targets: cr,
      y: cr.y - 42,
      scaleX: 1.5,
      scaleY: 1.5,
      angle: 360,
      alpha: 0,
      duration: 380,
      ease: "Back.easeOut",
      onComplete: () => {
        if (cr && cr.scene) cr.setVisible(false);
      },
    });

    return {
      idx: cr._idx,
      type: cr._type,
      spec,
    };
  },

  update(crystals, time, playerX, playerY, { moonActive, eclipseActive }) {
    (crystals || []).forEach((cr) => {
      if (!cr || cr._collected) return;

      const bobY = cr._baseY + Math.sin(time * 0.004 + cr._idx) * 5;
      cr.y = bobY;
      if (cr._glow) {
        cr._glow.setPosition(cr.x, bobY);
      }

      if (cr._type === "gold") {
        const pulse = 1 + Math.sin(time * 0.007 + cr._idx) * 0.1;
        cr.setScale(pulse);
        if (cr._glow) cr._glow.setScale(1.05 + Math.sin(time * 0.007) * 0.22);
      } else if (cr._type === "hidden") {
        const dist = Phaser.Math.Distance.Between(playerX, playerY, cr.x, bobY);
        const revealed = moonActive || eclipseActive || dist < 140;
        const targetAlpha = revealed ? (cr._previouslySaved ? 0.8 : 0.96) : 0.18;
        cr.setAlpha(Phaser.Math.Linear(cr.alpha, targetAlpha, 0.15));
        if (cr._glow) {
          cr._glow.setAlpha(revealed ? 0.28 : 0.05);
        }
      }
    });
  },
};
