/**
 * Animated Ancient Temple Background Scene displayed behind Menu / Level Select / Victory screens.
 */
import { AssetLoader } from "../assets/AssetLoader.js";
import { SCENE_KEYS, TEXTURE_KEYS } from "../config/constants.js";
import { reportError } from "../utils/errors.js";

export class MenuBgScene extends Phaser.Scene {
  constructor() {
    super({ key: SCENE_KEYS.MENU_BG });
    this.gears = [];
    this.motes = [];
  }

  create() {
    try {
      AssetLoader.ensureAssets(this);

      this.bgGfx = this.add.graphics();
      this.pillars = [];
      this.gears = [];
      this.motes = [];

      const gearSpecs = [
        { rx: 0.16, ry: 0.3, key: TEXTURE_KEYS.GEAR_LARGE, speed: 0.35 },
        { rx: 0.24, ry: 0.38, key: TEXTURE_KEYS.GEAR_SMALL, speed: -0.6 },
        { rx: 0.84, ry: 0.28, key: TEXTURE_KEYS.GEAR_LARGE, speed: -0.35 },
        { rx: 0.77, ry: 0.36, key: TEXTURE_KEYS.GEAR_SMALL, speed: 0.6 },
      ];
      gearSpecs.forEach((g) => {
        const sp = this.add.image(0, 0, g.key).setAlpha(0.32).setDepth(1);
        sp._spec = g;
        this.gears.push(sp);
      });

      for (let i = 0; i < 6; i++) {
        const p = this.add.image(0, 0, TEXTURE_KEYS.PILLAR_BG).setAlpha(0.38).setDepth(2);
        this.pillars.push(p);
      }

      for (let i = 0; i < 28; i++) {
        const m = this.add.image(
          Phaser.Math.Between(0, this.scale.width),
          Phaser.Math.Between(0, this.scale.height),
          TEXTURE_KEYS.PARTICLE_GLOW
        );
        m.setScale(Phaser.Math.FloatBetween(0.35, 1.0));
        m.setTint(i % 2 === 0 ? 0xf5c351 : 0x7ae9ff);
        m.setAlpha(Phaser.Math.FloatBetween(0.2, 0.7));
        m.setDepth(3);
        m._vy = Phaser.Math.FloatBetween(-18, -6);
        m._vx = Phaser.Math.FloatBetween(-8, 8);
        this.motes.push(m);
      }

      this.layoutScene(this.scale.width, this.scale.height);
      this.scale.on("resize", this.onResize, this);
      this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
        this.scale.off("resize", this.onResize, this);
      });
    } catch (err) {
      reportError("MenuBgScene.create", err, "Failed to render temple backdrop.");
    }
  }

  onResize(gameSize) {
    if (!this.scene || !this.scene.isActive()) return;
    this.layoutScene(gameSize.width, gameSize.height);
  }

  layoutScene(w, h) {
    if (!this.bgGfx) return;
    this.bgGfx.clear();
    this.bgGfx.fillGradientStyle(0x090b16, 0x090b16, 0x1b2140, 0x13172e, 1);
    this.bgGfx.fillRect(0, 0, w, h);

    this.bgGfx.fillStyle(0xf5c351, 0.08);
    this.bgGfx.fillCircle(w * 0.5, h * 0.28, Math.min(w, h) * 0.34);
    this.bgGfx.fillStyle(0x7ae9ff, 0.06);
    this.bgGfx.fillCircle(w * 0.5, h * 0.28, Math.min(w, h) * 0.22);

    this.gears.forEach((sp) => {
      sp.setPosition(w * sp._spec.rx, h * sp._spec.ry);
    });

    const step = w / (this.pillars.length + 1);
    this.pillars.forEach((p, idx) => {
      p.setPosition(step * (idx + 1), h * 0.62);
      p.setScale(Math.max(0.85, h / 460));
    });
  }

  update(time, delta) {
    const dt = delta / 1000;
    const w = this.scale.width;
    const h = this.scale.height;

    this.gears.forEach((sp) => {
      sp.rotation += sp._spec.speed * dt;
    });

    this.motes.forEach((m) => {
      m.x += m._vx * dt;
      m.y += m._vy * dt;
      if (m.y < -20) {
        m.y = h + 20;
        m.x = Phaser.Math.Between(0, w);
      }
      if (m.x < -20) m.x = w + 20;
      if (m.x > w + 20) m.x = -20;
    });
  }
}
