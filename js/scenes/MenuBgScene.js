/**
 * Animated Astronomical & Ancient Temple Background Scene
 * Displayed behind Main Menu, Level Selection, Settings, Credits, and Victory screens.
 */
import { AssetLoader } from "../assets/AssetLoader.js";
import { SCENE_KEYS, TEXTURE_KEYS } from "../config/constants.js";
import { reportError } from "../utils/errors.js";

const CONSTELLATION_NODES = [
  [0.12, 0.2],
  [0.19, 0.14],
  [0.27, 0.22],
  [0.22, 0.31],
  [0.74, 0.17],
  [0.82, 0.12],
  [0.89, 0.21],
  [0.81, 0.28],
];

const CONSTELLATION_EDGES = [
  [0, 1],
  [1, 2],
  [2, 3],
  [3, 0],
  [4, 5],
  [5, 6],
  [6, 7],
  [7, 5],
];

export class MenuBgScene extends Phaser.Scene {
  constructor() {
    super({ key: SCENE_KEYS.MENU_BG });
    this.gears = [];
    this.motes = [];
    this.stars = [];
    this.pillars = [];
    this.orbitAngle = 0;
  }

  create() {
    try {
      AssetLoader.ensureAssets(this);

      this.bgGfx = this.add.graphics().setDepth(0);
      this.astroGfx = this.add.graphics().setDepth(1);
      this.pillars = [];
      this.gears = [];
      this.motes = [];
      this.stars = [];

      // Twinkling astronomical starfield
      const starColors = [0xffffff, 0xffe599, 0xa7dcff, 0xd8b4ff];
      for (let i = 0; i < 80; i++) {
        this.stars.push({
          rx: Phaser.Math.FloatBetween(0.02, 0.98),
          ry: Phaser.Math.FloatBetween(0.02, 0.78),
          radius: Phaser.Math.FloatBetween(0.8, 2.2),
          color: starColors[i % starColors.length],
          phase: Phaser.Math.FloatBetween(0, Math.PI * 2),
          speed: Phaser.Math.FloatBetween(1.1, 3.0),
          baseAlpha: Phaser.Math.FloatBetween(0.28, 0.85),
        });
      }

      // Decorative rotating astrolabe temple gears
      const gearSpecs = [
        { rx: 0.15, ry: 0.33, key: TEXTURE_KEYS.GEAR_LARGE, speed: 0.32 },
        { rx: 0.23, ry: 0.42, key: TEXTURE_KEYS.GEAR_SMALL, speed: -0.58 },
        { rx: 0.85, ry: 0.31, key: TEXTURE_KEYS.GEAR_LARGE, speed: -0.32 },
        { rx: 0.78, ry: 0.4, key: TEXTURE_KEYS.GEAR_SMALL, speed: 0.58 },
      ];
      gearSpecs.forEach((g) => {
        const sp = this.add.image(0, 0, g.key).setAlpha(0.28).setDepth(2);
        sp._spec = g;
        this.gears.push(sp);
      });

      // Background Doric pillars framing the temple horizon
      for (let i = 0; i < 6; i++) {
        const p = this.add.image(0, 0, TEXTURE_KEYS.PILLAR_BG).setAlpha(0.32).setDepth(3);
        this.pillars.push(p);
      }

      // Floating luminescent temple motes
      for (let i = 0; i < 32; i++) {
        const m = this.add.image(
          Phaser.Math.Between(0, this.scale.width),
          Phaser.Math.Between(0, this.scale.height),
          TEXTURE_KEYS.PARTICLE_GLOW
        );
        m.setScale(Phaser.Math.FloatBetween(0.3, 0.95));
        m.setTint(i % 3 === 0 ? 0xc887ff : i % 2 === 0 ? 0xf5c351 : 0x7ae9ff);
        m.setAlpha(Phaser.Math.FloatBetween(0.18, 0.65));
        m.setDepth(4);
        m._vy = Phaser.Math.FloatBetween(-20, -7);
        m._vx = Phaser.Math.FloatBetween(-9, 9);
        this.motes.push(m);
      }

      this.layoutScene(this.scale.width, this.scale.height);
      this.scale.on("resize", this.onResize, this);
      this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
        this.scale.off("resize", this.onResize, this);
      });
    } catch (err) {
      reportError("MenuBgScene.create", err, "Failed to render astronomical temple backdrop.");
    }
  }

  onResize(gameSize) {
    if (!this.scene || !this.scene.isActive()) return;
    this.layoutScene(gameSize.width, gameSize.height);
  }

  layoutScene(w, h) {
    if (!this.bgGfx) return;
    this.bgGfx.clear();

    // Deep cosmos-to-temple twilight sky
    this.bgGfx.fillGradientStyle(0x060813, 0x090c1c, 0x1a2142, 0x11152c, 1);
    this.bgGfx.fillRect(0, 0, w, h);

    // Subtle cosmic nebula glows
    const cx = w * 0.5;
    const cy = h * 0.3;
    const baseR = Math.min(w, h);
    this.bgGfx.fillStyle(0xf5c351, 0.065);
    this.bgGfx.fillCircle(cx, cy, baseR * 0.42);
    this.bgGfx.fillStyle(0x7ae9ff, 0.055);
    this.bgGfx.fillCircle(cx, cy, baseR * 0.28);
    this.bgGfx.fillStyle(0x9b5de5, 0.05);
    this.bgGfx.fillCircle(w * 0.22, h * 0.24, baseR * 0.26);
    this.bgGfx.fillCircle(w * 0.78, h * 0.24, baseR * 0.26);

    // Constellation lines
    this.bgGfx.lineStyle(1, 0x9fd7ff, 0.16);
    CONSTELLATION_EDGES.forEach(([a, b]) => {
      const na = CONSTELLATION_NODES[a];
      const nb = CONSTELLATION_NODES[b];
      this.bgGfx.lineBetween(na[0] * w, na[1] * h, nb[0] * w, nb[1] * h);
    });
    CONSTELLATION_NODES.forEach(([nx, ny]) => {
      this.bgGfx.fillStyle(0xd8f1ff, 0.45);
      this.bgGfx.fillCircle(nx * w, ny * h, 2.2);
    });

    this.gears.forEach((sp) => {
      sp.setPosition(w * sp._spec.rx, h * sp._spec.ry);
    });

    const step = w / (this.pillars.length + 1);
    this.pillars.forEach((p, idx) => {
      p.setPosition(step * (idx + 1), h * 0.66);
      p.setScale(Math.max(0.8, h / 470));
    });
  }

  _drawAstronomicalOrrery(time, w, h) {
    if (!this.astroGfx) return;
    this.astroGfx.clear();

    // Twinkling stars
    for (let i = 0; i < this.stars.length; i++) {
      const s = this.stars[i];
      const twinkle = 0.55 + 0.45 * Math.sin(time * 0.001 * s.speed + s.phase);
      this.astroGfx.fillStyle(s.color, s.baseAlpha * twinkle);
      this.astroGfx.fillCircle(s.rx * w, s.ry * h, s.radius);
    }

    // Concentric astrolabe orbital rings
    const cx = w * 0.5;
    const cy = h * 0.3;
    const rOuter = Math.min(w, h) * 0.34;
    const rMid = Math.min(w, h) * 0.25;
    const rInner = Math.min(w, h) * 0.15;

    this.astroGfx.lineStyle(1.4, 0xf5c351, 0.18);
    this.astroGfx.strokeCircle(cx, cy, rOuter);
    this.astroGfx.lineStyle(1.2, 0x9fd7ff, 0.22);
    this.astroGfx.strokeCircle(cx, cy, rMid);
    this.astroGfx.lineStyle(1, 0xc887ff, 0.2);
    this.astroGfx.strokeCircle(cx, cy, rInner);

    // Tick marks rotating around outer ring
    for (let i = 0; i < 12; i++) {
      const a = this.orbitAngle * 0.25 + (i * Math.PI * 2) / 12;
      const x1 = cx + Math.cos(a) * (rOuter - 5);
      const y1 = cy + Math.sin(a) * (rOuter - 5);
      const x2 = cx + Math.cos(a) * (rOuter + 5);
      const y2 = cy + Math.sin(a) * (rOuter + 5);
      this.astroGfx.lineStyle(1.4, 0xf5c351, 0.28);
      this.astroGfx.lineBetween(x1, y1, x2, y2);
    }

    // Orbiting Sun body
    const sunX = cx + Math.cos(this.orbitAngle) * rOuter;
    const sunY = cy + Math.sin(this.orbitAngle) * rOuter * 0.86;
    this.astroGfx.fillStyle(0xf5c351, 0.16);
    this.astroGfx.fillCircle(sunX, sunY, 18);
    this.astroGfx.fillStyle(0xffe58f, 0.85);
    this.astroGfx.fillCircle(sunX, sunY, 7.5);

    // Orbiting Moon body (opposite phase)
    const moonAngle = -this.orbitAngle * 1.35 + Math.PI;
    const moonX = cx + Math.cos(moonAngle) * rMid;
    const moonY = cy + Math.sin(moonAngle) * rMid * 0.9;
    this.astroGfx.fillStyle(0x7ae9ff, 0.16);
    this.astroGfx.fillCircle(moonX, moonY, 14);
    this.astroGfx.fillStyle(0xd8f1ff, 0.85);
    this.astroGfx.fillCircle(moonX, moonY, 6);

    // Subtle pulsing eclipse halo at center
    const pulse = 0.7 + 0.3 * Math.sin(time * 0.0022);
    this.astroGfx.lineStyle(2, 0xffe58f, 0.12 * pulse);
    this.astroGfx.strokeCircle(cx, cy, rInner * (0.94 + 0.06 * pulse));
  }

  update(time, delta) {
    const dt = delta / 1000;
    const w = this.scale.width;
    const h = this.scale.height;

    this.orbitAngle += 0.22 * dt;
    this._drawAstronomicalOrrery(time, w, h);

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
