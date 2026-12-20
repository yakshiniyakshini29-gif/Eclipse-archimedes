/**
 * Procedural 2D Canvas Texture & Spritesheet Generator for Eclipse Archimedes.
 * Produces Ancient Greek temple architecture, Archimedes spritesheet, gears, crystals, and FX.
 */
import { TEXTURE_KEYS } from "../config/constants.js";
import { GameError } from "../utils/errors.js";
import { drawRoundedRect } from "../utils/math.js";

function makeCanvas(width, height, keyHint = "texture") {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new GameError(`Failed to acquire 2D canvas context for "${keyHint}"`, {
      code: "CANVAS_CONTEXT_ERROR",
      context: "TextureFactory.makeCanvas",
    });
  }
  return [canvas, ctx];
}

function registerCanvas(scene, key, canvas) {
  if (!scene || !scene.textures) {
    throw new GameError(`Invalid Phaser scene passed to registerCanvas("${key}")`, {
      code: "TEXTURE_SCENE_INVALID",
      context: "TextureFactory.registerCanvas",
    });
  }
  if (scene.textures.exists(key)) return;
  scene.textures.addCanvas(key, canvas);
}

const ARCHIMEDES_POSES = [
  // Idle (0..3): gentle breathing & astrolabe pulse
  { bob: 0, lean: 0, crouch: 0, legA: 0, legB: 0, liftA: 0, liftB: 0, armX: 0, armY: 0, scarfX: -3, scarfY: 0, orb: 1.0, collapse: 0 },
  { bob: 0.8, lean: 0, crouch: 0, legA: 0, legB: 0, liftA: 0, liftB: 0, armX: 0.5, armY: 0.6, scarfX: -4.5, scarfY: -0.5, orb: 1.15, collapse: 0 },
  { bob: 1.4, lean: 0, crouch: 0, legA: 0, legB: 0, liftA: 0, liftB: 0, armX: 0.8, armY: 1, scarfX: -5.5, scarfY: -1, orb: 1.25, collapse: 0 },
  { bob: 0.6, lean: 0, crouch: 0, legA: 0, legB: 0, liftA: 0, liftB: 0, armX: 0.3, armY: 0.4, scarfX: -4, scarfY: -0.5, orb: 1.1, collapse: 0 },

  // Walking (4..7): balanced stride & mild arm swing
  { bob: -0.6, lean: 0.04, crouch: 0, legA: -4.5, legB: 4.5, liftA: 1.5, liftB: 0, armX: 2, armY: -0.5, scarfX: -5.5, scarfY: -1, orb: 1.0, collapse: 0 },
  { bob: 0.4, lean: 0.04, crouch: 0, legA: -1.5, legB: 1.5, liftA: 0.5, liftB: 0.5, armX: 0.5, armY: 0, scarfX: -5, scarfY: -0.5, orb: 1.0, collapse: 0 },
  { bob: -0.6, lean: 0.04, crouch: 0, legA: 4.5, legB: -4.5, liftA: 0, liftB: 1.5, armX: -2, armY: 0.5, scarfX: -6, scarfY: -1, orb: 1.0, collapse: 0 },
  { bob: 0.4, lean: 0.04, crouch: 0, legA: 1.5, legB: -1.5, liftA: 0.5, liftB: 0.5, armX: -0.5, armY: 0, scarfX: -5, scarfY: -0.5, orb: 1.0, collapse: 0 },

  // Running (8..13): forward lean, dynamic stride, trailing scarf
  { bob: -2, lean: 0.12, crouch: 0.5, legA: -8.5, legB: 8.5, liftA: 3.5, liftB: 1, armX: 4.5, armY: -2, scarfX: -10, scarfY: -2.5, orb: 1.1, collapse: 0 },
  { bob: -0.5, lean: 0.13, crouch: 0.8, legA: -4, legB: 4.5, liftA: 2, liftB: 0, armX: 2.5, armY: -1, scarfX: -11, scarfY: -1.5, orb: 1.1, collapse: 0 },
  { bob: 0.5, lean: 0.12, crouch: 0.5, legA: 0.5, legB: -0.5, liftA: 0, liftB: 3, armX: 0, armY: 0, scarfX: -9.5, scarfY: -2, orb: 1.05, collapse: 0 },
  { bob: -2, lean: 0.12, crouch: 0.5, legA: 8.5, legB: -8.5, liftA: 1, liftB: 3.5, armX: -4.5, armY: 1.5, scarfX: -11, scarfY: -2.5, orb: 1.1, collapse: 0 },
  { bob: -0.5, lean: 0.13, crouch: 0.8, legA: 4, legB: -4.5, liftA: 0, liftB: 2, armX: -2.5, armY: 0.5, scarfX: -10, scarfY: -1.5, orb: 1.1, collapse: 0 },
  { bob: 0.5, lean: 0.12, crouch: 0.5, legA: -0.5, legB: 0.5, liftA: 3, liftB: 0, armX: 0, armY: 0, scarfX: -9, scarfY: -2, orb: 1.05, collapse: 0 },

  // Jumping (14..15): launch spring & upward knee tuck
  { bob: -2.5, lean: 0.08, crouch: 0, legA: -4, legB: 5, liftA: 3, liftB: 2, armX: 3.5, armY: -4.5, scarfX: -7, scarfY: 3, orb: 1.25, collapse: 0 },
  { bob: -3.5, lean: 0.06, crouch: 0, legA: -6, legB: 6.5, liftA: 5.5, liftB: 3.5, armX: 4, armY: -6, scarfX: -6.5, scarfY: 5, orb: 1.3, collapse: 0 },

  // Falling (16..17): bracing legs, outstretched arm, upward streaming scarf
  { bob: -1, lean: -0.04, crouch: 0, legA: -5.5, legB: 5.5, liftA: 1.5, liftB: 2.5, armX: 5, armY: -4, scarfX: -8, scarfY: -9, orb: 1.0, collapse: 0 },
  { bob: -0.5, lean: -0.05, crouch: 0, legA: -4.5, legB: 6.5, liftA: 2.5, liftB: 1.5, armX: 5.5, armY: -5, scarfX: -9.5, scarfY: -11, orb: 1.05, collapse: 0 },

  // Landing (18..19): impact crouch squash & recovery
  { bob: 4.5, lean: 0.1, crouch: 4.5, legA: -5, legB: 5, liftA: 0, liftB: 0, armX: 2.5, armY: 2.5, scarfX: -7, scarfY: 1, orb: 0.95, collapse: 0 },
  { bob: 2.0, lean: 0.05, crouch: 2.0, legA: -2.5, legB: 2.5, liftA: 0, liftB: 0, armX: 1, armY: 1, scarfX: -4.5, scarfY: 0, orb: 1.0, collapse: 0 },

  // Interaction (20..22): reaching forward with glowing astrolabe orb
  { bob: 0.5, lean: 0.08, crouch: 0.5, legA: -2, legB: 3, liftA: 0, liftB: 0, armX: 5, armY: -2.5, scarfX: -5, scarfY: -1, orb: 1.35, collapse: 0 },
  { bob: 0, lean: 0.14, crouch: 0.5, legA: -3, legB: 4, liftA: 0, liftB: 0, armX: 8.5, armY: -4.5, scarfX: -6, scarfY: -1.5, orb: 1.65, collapse: 0 },
  { bob: 0.5, lean: 0.08, crouch: 0.5, legA: -2, legB: 3, liftA: 0, liftB: 0, armX: 6, armY: -3, scarfX: -4.5, scarfY: -0.5, orb: 1.4, collapse: 0 },

  // Death (23..26): stagger, buckle, collapse, orb fade
  { bob: 1.5, lean: -0.18, crouch: 1.5, legA: -3, legB: 4, liftA: 0, liftB: 1, armX: -2, armY: -3, scarfX: -7, scarfY: -2, orb: 0.85, collapse: 0.2 },
  { bob: 5.5, lean: -0.35, crouch: 4, legA: -5, legB: 3, liftA: 1, liftB: 0, armX: -3, armY: 1, scarfX: -8, scarfY: 2, orb: 0.65, collapse: 0.45 },
  { bob: 11, lean: -0.75, crouch: 5, legA: -6, legB: 4, liftA: 2, liftB: 1, armX: -4, armY: 3, scarfX: -9, scarfY: 5, orb: 0.35, collapse: 0.75 },
  { bob: 15, lean: -1.15, crouch: 6, legA: -7, legB: 5, liftA: 3, liftB: 2, armX: -4, armY: 4, scarfX: -10, scarfY: 7, orb: 0.15, collapse: 1.0 },
];

function drawArchimedesFrame(ctx, ox, oy, p) {
  ctx.save();
  ctx.translate(ox, oy);

  const bodyY = p.bob + p.crouch;
  if (p.lean !== 0) {
    ctx.translate(22, 46);
    ctx.rotate(p.lean);
    ctx.translate(-22, -46);
  }

  // Flowing scarf behind Archimedes
  ctx.fillStyle = "#c93b4b";
  ctx.beginPath();
  ctx.moveTo(15, 22 + bodyY);
  ctx.quadraticCurveTo(6 + p.scarfX, 26 + bodyY + p.scarfY * 0.5, 5 + p.scarfX, 37 + bodyY + p.scarfY);
  ctx.lineTo(13, 34 + bodyY);
  ctx.closePath();
  ctx.fill();

  // Legs
  const footYBase = 50;
  ctx.strokeStyle = "#d9a97c";
  ctx.lineWidth = 4;
  ctx.lineCap = "round";

  ctx.beginPath();
  ctx.moveTo(20, 39 + bodyY);
  ctx.lineTo(19 + p.legB * 0.65, footYBase - p.liftB);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(24, 39 + bodyY);
  ctx.lineTo(25 + p.legA * 0.65, footYBase - p.liftA);
  ctx.stroke();

  // Sandal straps
  ctx.fillStyle = "#8a5a2b";
  ctx.fillRect(16 + p.legB * 0.65, footYBase - 2 - p.liftB, 7, 4);
  ctx.fillRect(22 + p.legA * 0.65, footYBase - 2 - p.liftA, 7, 4);

  // Greek Chiton Tunic
  const tunicGrad = ctx.createLinearGradient(14, 18 + bodyY, 30, 41 + bodyY);
  tunicGrad.addColorStop(0, "#f5efe0");
  tunicGrad.addColorStop(1, "#cbd5e8");
  ctx.fillStyle = tunicGrad;
  ctx.beginPath();
  drawRoundedRect(ctx, 14, 19 + bodyY, 16, Math.max(16, 22 - p.crouch * 0.4), 4);
  ctx.fill();

  // Gold/Blue sash & belt
  ctx.fillStyle = "#29528a";
  ctx.fillRect(14, 30 + bodyY - p.crouch * 0.2, 16, 4);
  ctx.fillStyle = "#f5c351";
  ctx.fillRect(14, 31 + bodyY - p.crouch * 0.2, 16, 2);

  // Bronze Pauldron
  ctx.fillStyle = "#d99b38";
  ctx.beginPath();
  ctx.arc(22, 21 + bodyY, 6, Math.PI, 0);
  ctx.fill();

  // Head
  ctx.fillStyle = "#f1c29b";
  ctx.beginPath();
  ctx.arc(22, 12 + bodyY, 7.2, 0, Math.PI * 2);
  ctx.fill();

  // Hair
  ctx.fillStyle = "#4b2e21";
  ctx.beginPath();
  ctx.arc(21.5, 10 + bodyY, 7.4, Math.PI * 0.9, Math.PI * 2.05);
  ctx.fill();

  // Brass Inventor Goggles
  ctx.fillStyle = "#d99b38";
  ctx.fillRect(16, 6 + bodyY, 12, 4);
  ctx.fillStyle = p.collapse > 0.6 ? "#4c6b78" : "#7ae9ff";
  ctx.fillRect(18, 6.8 + bodyY, 3.5, 2.4);
  ctx.fillRect(23, 6.8 + bodyY, 3.5, 2.4);

  // Eye (closed / wincing during death collapse)
  ctx.fillStyle = "#1b1d2e";
  if (p.collapse > 0.35) {
    ctx.fillRect(24.5, 12 + bodyY, 3, 1.3);
  } else {
    ctx.fillRect(25, 11 + bodyY, 2, 2.5);
  }

  // Front Arm + Glowing Astrolabe Orb
  const handX = 28 + p.armX;
  const handY = 30 + bodyY + p.armY;
  ctx.strokeStyle = "#e8b68c";
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(22, 23 + bodyY);
  ctx.lineTo(handX, handY);
  ctx.stroke();

  if (p.orb > 0.2) {
    if (p.orb > 1.2) {
      ctx.fillStyle = `rgba(122, 233, 255, ${Math.min(0.45, (p.orb - 1) * 0.65)})`;
      ctx.beginPath();
      ctx.arc(handX + 2, handY, 5.8 * p.orb, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = "#f5c351";
    ctx.beginPath();
    ctx.arc(handX + 2, handY, 3.2 * Math.min(1.25, p.orb), 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#7ae9ff";
    ctx.beginPath();
    ctx.arc(handX + 2, handY, 1.6 * Math.min(1.25, p.orb), 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function makeCelestialPlatform(scene, key, { edgeColor, centerColor, borderColor, emblemDark, crescentCutColor }) {
  const [c, ctx] = makeCanvas(120, 24, key);
  const g = ctx.createLinearGradient(0, 0, 120, 0);
  g.addColorStop(0, edgeColor);
  g.addColorStop(0.5, centerColor);
  g.addColorStop(1, edgeColor);

  ctx.fillStyle = g;
  ctx.beginPath();
  drawRoundedRect(ctx, 1, 2, 118, 20, 6);
  ctx.fill();
  ctx.strokeStyle = borderColor;
  ctx.lineWidth = 2;
  ctx.stroke();

  [24, 60, 96].forEach((cx) => {
    ctx.fillStyle = emblemDark;
    ctx.beginPath();
    ctx.arc(cx, 12, 4.5, 0, Math.PI * 2);
    ctx.fill();

    if (crescentCutColor) {
      ctx.fillStyle = crescentCutColor;
      ctx.beginPath();
      ctx.arc(cx + 2, 11, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
  });

  registerCanvas(scene, key, c);
}

function makeDoor(scene, key, c1, c2, badgeColor, symbol) {
  const [c, ctx] = makeCanvas(32, 120, key);
  const g = ctx.createLinearGradient(0, 0, 32, 0);
  g.addColorStop(0, c1);
  g.addColorStop(0.5, c2);
  g.addColorStop(1, c1);
  ctx.fillStyle = g;
  ctx.fillRect(2, 0, 28, 120);
  ctx.strokeStyle = badgeColor;
  ctx.lineWidth = 2;
  ctx.strokeRect(3, 2, 26, 116);
  ctx.fillStyle = badgeColor;
  ctx.beginPath();
  ctx.arc(16, 60, 8, 0, Math.PI * 2);
  ctx.fill();
  if (symbol === "moon") {
    ctx.fillStyle = c1;
    ctx.beginPath();
    ctx.arc(19, 59, 6, 0, Math.PI * 2);
    ctx.fill();
  } else if (symbol === "eclipse") {
    ctx.fillStyle = "#221036";
    ctx.beginPath();
    ctx.arc(16, 60, 4.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (symbol === "locked") {
    ctx.fillStyle = "#2b0d14";
    ctx.beginPath();
    ctx.arc(16, 58, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(14.5, 59, 3, 6);
  } else if (symbol === "timed") {
    ctx.fillStyle = "#0e2230";
    ctx.beginPath();
    ctx.moveTo(11, 55);
    ctx.lineTo(21, 55);
    ctx.lineTo(16, 60);
    ctx.lineTo(21, 65);
    ctx.lineTo(11, 65);
    ctx.lineTo(16, 60);
    ctx.closePath();
    ctx.fill();
  }
  registerCanvas(scene, key, c);
}

function makeLever(scene, key, active) {
  const [c, ctx] = makeCanvas(40, 40, key);
  ctx.fillStyle = "#4d556e";
  ctx.fillRect(8, 30, 24, 10);
  ctx.strokeStyle = "#d99b38";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(20, 32);
  ctx.lineTo(active ? 32 : 8, 10);
  ctx.stroke();
  ctx.fillStyle = active ? "#6dffb8" : "#ff6b7a";
  ctx.beginPath();
  ctx.arc(active ? 32 : 8, 10, 5, 0, Math.PI * 2);
  ctx.fill();
  registerCanvas(scene, key, c);
}

function makePlate(scene, key, down) {
  const [c, ctx] = makeCanvas(48, 16, key);
  ctx.fillStyle = "#3c4359";
  ctx.fillRect(2, 10, 44, 6);
  ctx.fillStyle = down ? "#7ae9ff" : "#f5c351";
  ctx.fillRect(6, down ? 7 : 3, 36, 6);
  registerCanvas(scene, key, c);
}

function makeGear(scene, key, size, teeth, color) {
  const [c, ctx] = makeCanvas(size, size, key);
  const r = size / 2;
  ctx.translate(r, r);
  ctx.fillStyle = color;
  for (let i = 0; i < teeth; i++) {
    ctx.save();
    ctx.rotate((i * Math.PI * 2) / teeth);
    ctx.fillRect(-5, -r + 1, 10, 10);
    ctx.restore();
  }
  ctx.beginPath();
  ctx.arc(0, 0, r - 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#191e30";
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.42, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#ffe296";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, r - 9, 0, Math.PI * 2);
  ctx.stroke();
  registerCanvas(scene, key, c);
}

function makeCheckpoint(scene, key, lit) {
  const [c, ctx] = makeCanvas(36, 56, key);
  ctx.fillStyle = "#48516e";
  ctx.fillRect(10, 26, 16, 30);
  ctx.fillStyle = "#d99b38";
  ctx.fillRect(6, 22, 24, 6);
  if (lit) {
    const fg = ctx.createRadialGradient(18, 13, 2, 18, 14, 13);
    fg.addColorStop(0, "#ffffff");
    fg.addColorStop(0.5, "#ffe066");
    fg.addColorStop(1, "rgba(255,140,40,0)");
    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.arc(18, 13, 13, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = "#262b3d";
    ctx.beginPath();
    ctx.arc(18, 18, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  registerCanvas(scene, key, c);
}

export const TextureFactory = {
  generateAll(scene) {
    if (!scene || !scene.textures) {
      throw new GameError("Cannot generate textures without a valid Phaser scene.", {
        code: "TEXTURE_SCENE_MISSING",
        context: "TextureFactory.generateAll",
      });
    }

    // 1. Archimedes Player Spritesheet (27 frames, 44x56)
    if (!scene.textures.exists(TEXTURE_KEYS.PLAYER)) {
      const [c, ctx] = makeCanvas(44 * ARCHIMEDES_POSES.length, 56, TEXTURE_KEYS.PLAYER);
      ARCHIMEDES_POSES.forEach((pose, idx) => drawArchimedesFrame(ctx, idx * 44, 0, pose));
      scene.textures.addSpriteSheet(TEXTURE_KEYS.PLAYER, c, { frameWidth: 44, frameHeight: 56 });
    }

    // 2. Stone Block (40x40)
    if (!scene.textures.exists(TEXTURE_KEYS.STONE_BLOCK)) {
      const [c, ctx] = makeCanvas(40, 40, TEXTURE_KEYS.STONE_BLOCK);
      const g = ctx.createLinearGradient(0, 0, 0, 40);
      g.addColorStop(0, "#4f5978");
      g.addColorStop(1, "#2c334a");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 40, 40);
      ctx.fillStyle = "#7c88ab";
      ctx.fillRect(0, 0, 40, 5);
      ctx.strokeStyle = "#9da9cc";
      ctx.lineWidth = 1.6;
      ctx.strokeRect(4, 9, 32, 26);
      ctx.strokeStyle = "rgba(245, 195, 81, 0.35)";
      ctx.beginPath();
      ctx.moveTo(8, 16);
      ctx.lineTo(16, 16);
      ctx.lineTo(16, 24);
      ctx.lineTo(12, 24);
      ctx.moveTo(24, 16);
      ctx.lineTo(32, 16);
      ctx.lineTo(32, 24);
      ctx.lineTo(28, 24);
      ctx.stroke();
      registerCanvas(scene, TEXTURE_KEYS.STONE_BLOCK, c);
    }

    // 3. Background Doric Pillar (64x240)
    if (!scene.textures.exists(TEXTURE_KEYS.PILLAR_BG)) {
      const [c, ctx] = makeCanvas(64, 240, TEXTURE_KEYS.PILLAR_BG);
      const g = ctx.createLinearGradient(8, 0, 56, 0);
      g.addColorStop(0, "#1c2238");
      g.addColorStop(0.5, "#343e61");
      g.addColorStop(1, "#181d30");
      ctx.fillStyle = g;
      ctx.fillRect(10, 18, 44, 204);
      ctx.strokeStyle = "rgba(10, 13, 25, 0.45)";
      ctx.lineWidth = 2;
      for (let x = 18; x <= 46; x += 7) {
        ctx.beginPath();
        ctx.moveTo(x, 20);
        ctx.lineTo(x, 220);
        ctx.stroke();
      }
      ctx.fillStyle = "#414c75";
      ctx.fillRect(2, 0, 60, 18);
      ctx.fillRect(4, 222, 56, 18);
      registerCanvas(scene, TEXTURE_KEYS.PILLAR_BG, c);
    }

    // 4 & 5. Solar & Moon Platforms (shared builder)
    makeCelestialPlatform(scene, TEXTURE_KEYS.SUN_PLATFORM, {
      edgeColor: "#b86d14",
      centerColor: "#ffcf5c",
      borderColor: "#fff1b8",
      emblemDark: "#703c04",
      crescentCutColor: null,
    });
    makeCelestialPlatform(scene, TEXTURE_KEYS.MOON_PLATFORM, {
      edgeColor: "#35538a",
      centerColor: "#a7dcff",
      borderColor: "#e2f4ff",
      emblemDark: "#1b2c4d",
      crescentCutColor: "#a7dcff",
    });

    // 5b. Disappearing Phase Platform (120x24)
    if (!scene.textures.exists(TEXTURE_KEYS.DISAPPEAR_PLATFORM)) {
      const [c, ctx] = makeCanvas(120, 24, TEXTURE_KEYS.DISAPPEAR_PLATFORM);
      const g = ctx.createLinearGradient(0, 0, 120, 0);
      g.addColorStop(0, "#382669");
      g.addColorStop(0.5, "#6b4cb8");
      g.addColorStop(1, "#382669");
      ctx.fillStyle = g;
      ctx.beginPath();
      drawRoundedRect(ctx, 1, 2, 118, 20, 6);
      ctx.fill();
      ctx.setLineDash([7, 4]);
      ctx.strokeStyle = "#b5a8ff";
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.setLineDash([]);
      [28, 60, 92].forEach((cx) => {
        ctx.fillStyle = "#e0d8ff";
        ctx.beginPath();
        ctx.moveTo(cx, 6);
        ctx.lineTo(cx + 5, 12);
        ctx.lineTo(cx, 18);
        ctx.lineTo(cx - 5, 12);
        ctx.closePath();
        ctx.fill();
      });
      registerCanvas(scene, TEXTURE_KEYS.DISAPPEAR_PLATFORM, c);
    }

    // 5c. Rotating Wheel Carriage Platform (104x22)
    if (!scene.textures.exists(TEXTURE_KEYS.ROTATING_PLATFORM)) {
      const [c, ctx] = makeCanvas(104, 22, TEXTURE_KEYS.ROTATING_PLATFORM);
      const g = ctx.createLinearGradient(0, 0, 0, 22);
      g.addColorStop(0, "#70532c");
      g.addColorStop(1, "#3a2b18");
      ctx.fillStyle = g;
      ctx.beginPath();
      drawRoundedRect(ctx, 1, 1, 102, 20, 5);
      ctx.fill();
      ctx.strokeStyle = "#f5c351";
      ctx.lineWidth = 2;
      ctx.stroke();
      [14, 52, 90].forEach((bx) => {
        ctx.fillStyle = "#ffd97d";
        ctx.beginPath();
        ctx.arc(bx, 11, 3.5, 0, Math.PI * 2);
        ctx.fill();
      });
      registerCanvas(scene, TEXTURE_KEYS.ROTATING_PLATFORM, c);
    }

    // 5d. One-Way Pass-Through Platform (120x16)
    if (!scene.textures.exists(TEXTURE_KEYS.ONEWAY_PLATFORM)) {
      const [c, ctx] = makeCanvas(120, 16, TEXTURE_KEYS.ONEWAY_PLATFORM);
      const g = ctx.createLinearGradient(0, 0, 120, 0);
      g.addColorStop(0, "#245463");
      g.addColorStop(0.5, "#3a8da3");
      g.addColorStop(1, "#245463");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 120, 7);
      ctx.fillStyle = "#9ef3ff";
      ctx.fillRect(0, 0, 120, 2.5);
      ctx.strokeStyle = "rgba(158, 243, 255, 0.55)";
      ctx.lineWidth = 1.6;
      for (let x = 14; x < 112; x += 22) {
        ctx.beginPath();
        ctx.moveTo(x - 5, 13);
        ctx.lineTo(x, 8);
        ctx.lineTo(x + 5, 13);
        ctx.stroke();
      }
      registerCanvas(scene, TEXTURE_KEYS.ONEWAY_PLATFORM, c);
    }

    // 6. Doors
    makeDoor(scene, TEXTURE_KEYS.MECH_DOOR, "#4a3828", "#8f6e48", "#f5c351", "sun");
    makeDoor(scene, TEXTURE_KEYS.SUN_DOOR, "#8a4d0c", "#f5c351", "#fff0a8", "sun");
    makeDoor(scene, TEXTURE_KEYS.ECLIPSE_DOOR, "#381c5c", "#9855e8", "#ffe48f", "eclipse");
    makeDoor(scene, TEXTURE_KEYS.LOCKED_DOOR, "#4f1d28", "#9e3848", "#ffd479", "locked");
    makeDoor(scene, TEXTURE_KEYS.TIMED_DOOR, "#183e54", "#378ab0", "#9ef3ff", "timed");

    // 7. Pushable Brass-Stone Crate (40x40)
    if (!scene.textures.exists(TEXTURE_KEYS.PUSH_BLOCK)) {
      const [c, ctx] = makeCanvas(40, 40, TEXTURE_KEYS.PUSH_BLOCK);
      ctx.fillStyle = "#7a5b3a";
      ctx.fillRect(1, 1, 38, 38);
      ctx.strokeStyle = "#d9a95b";
      ctx.lineWidth = 3;
      ctx.strokeRect(2.5, 2.5, 35, 35);
      ctx.beginPath();
      ctx.moveTo(4, 4);
      ctx.lineTo(36, 36);
      ctx.moveTo(36, 4);
      ctx.lineTo(4, 36);
      ctx.stroke();
      ctx.fillStyle = "#f5c351";
      ctx.fillRect(15, 15, 10, 10);
      registerCanvas(scene, TEXTURE_KEYS.PUSH_BLOCK, c);
    }

    // 8. Moon-Bound Gravity Block (40x40)
    if (!scene.textures.exists(TEXTURE_KEYS.GRAVITY_BLOCK)) {
      const [c, ctx] = makeCanvas(40, 40, TEXTURE_KEYS.GRAVITY_BLOCK);
      const g = ctx.createLinearGradient(0, 0, 40, 40);
      g.addColorStop(0, "#243b6b");
      g.addColorStop(1, "#131e38");
      ctx.fillStyle = g;
      ctx.fillRect(1, 1, 38, 38);
      ctx.strokeStyle = "#9fd7ff";
      ctx.lineWidth = 3;
      ctx.strokeRect(2.5, 2.5, 35, 35);
      ctx.fillStyle = "#bce6ff";
      ctx.beginPath();
      ctx.arc(20, 20, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#192a4f";
      ctx.beginPath();
      ctx.arc(24, 18, 7.5, 0, Math.PI * 2);
      ctx.fill();
      registerCanvas(scene, TEXTURE_KEYS.GRAVITY_BLOCK, c);
    }

    // 9. Falling Cracked Block (48x28)
    if (!scene.textures.exists(TEXTURE_KEYS.FALLING_BLOCK)) {
      const [c, ctx] = makeCanvas(48, 28, TEXTURE_KEYS.FALLING_BLOCK);
      ctx.fillStyle = "#6e5a4f";
      ctx.beginPath();
      drawRoundedRect(ctx, 1, 1, 46, 26, 4);
      ctx.fill();
      ctx.strokeStyle = "#b09887";
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.strokeStyle = "#2b1f1a";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(14, 2);
      ctx.lineTo(20, 13);
      ctx.lineTo(17, 25);
      ctx.moveTo(32, 3);
      ctx.lineTo(27, 15);
      ctx.lineTo(35, 24);
      ctx.stroke();
      registerCanvas(scene, TEXTURE_KEYS.FALLING_BLOCK, c);
    }

    // 10. Levers
    makeLever(scene, TEXTURE_KEYS.LEVER_OFF, false);
    makeLever(scene, TEXTURE_KEYS.LEVER_ON, true);

    // 11. Pressure Plates
    makePlate(scene, TEXTURE_KEYS.PLATE_UP, false);
    makePlate(scene, TEXTURE_KEYS.PLATE_DOWN, true);

    // 11b. Energy Switches (36x52)
    function makeEnergySwitch(key, active) {
      const [c, ctx] = makeCanvas(36, 52, key);
      // Stone-bronze pedestal
      ctx.fillStyle = "#323a56";
      ctx.fillRect(8, 30, 20, 22);
      ctx.fillStyle = "#d99b38";
      ctx.fillRect(5, 27, 26, 5);
      // Crystal prism housing
      ctx.strokeStyle = active ? "#9ef3ff" : "#6c7699";
      ctx.lineWidth = 2;
      ctx.strokeRect(10, 8, 16, 18);
      if (active) {
        const g = ctx.createRadialGradient(18, 17, 1, 18, 17, 11);
        g.addColorStop(0, "#ffffff");
        g.addColorStop(0.45, "#72f2ff");
        g.addColorStop(1, "rgba(114, 242, 255, 0)");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(18, 17, 11, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = "#232942";
        ctx.beginPath();
        ctx.arc(18, 17, 5.5, 0, Math.PI * 2);
        ctx.fill();
      }
      registerCanvas(scene, key, c);
    }
    makeEnergySwitch(TEXTURE_KEYS.ENERGY_SWITCH_OFF, false);
    makeEnergySwitch(TEXTURE_KEYS.ENERGY_SWITCH_ON, true);

    // 12. Eclipse Altar (48x56)
    if (!scene.textures.exists(TEXTURE_KEYS.ECLIPSE_ALTAR)) {
      const [c, ctx] = makeCanvas(48, 56, TEXTURE_KEYS.ECLIPSE_ALTAR);
      ctx.fillStyle = "#3a3154";
      ctx.fillRect(10, 34, 28, 22);
      ctx.fillStyle = "#f5c351";
      ctx.fillRect(6, 30, 36, 6);
      ctx.strokeStyle = "#d69eff";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(24, 18, 13, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = "#ffe58f";
      ctx.beginPath();
      ctx.arc(24, 18, 6, 0, Math.PI * 2);
      ctx.fill();
      registerCanvas(scene, TEXTURE_KEYS.ECLIPSE_ALTAR, c);
    }

    // 13. Ancient Gears (84x84, 66x66, 48x48)
    makeGear(scene, TEXTURE_KEYS.GEAR_LARGE, 84, 12, "#b8822e");
    makeGear(scene, TEXTURE_KEYS.GEAR_MEDIUM, 66, 10, "#c78e35");
    makeGear(scene, TEXTURE_KEYS.GEAR_SMALL, 48, 8, "#d49b3d");

    // 14. Saw-Gear Moving Trap (44x44)
    if (!scene.textures.exists(TEXTURE_KEYS.SAW_TRAP)) {
      const [c, ctx] = makeCanvas(44, 44, TEXTURE_KEYS.SAW_TRAP);
      ctx.translate(22, 22);
      ctx.fillStyle = "#cfd9eb";
      for (let i = 0; i < 8; i++) {
        ctx.save();
        ctx.rotate((i * Math.PI) / 4);
        ctx.beginPath();
        ctx.moveTo(-4, -14);
        ctx.lineTo(0, -22);
        ctx.lineTo(4, -14);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
      ctx.fillStyle = "#7a303c";
      ctx.beginPath();
      ctx.arc(0, 0, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#ff5c6c";
      ctx.beginPath();
      ctx.arc(0, 0, 5, 0, Math.PI * 2);
      ctx.fill();
      registerCanvas(scene, TEXTURE_KEYS.SAW_TRAP, c);
    }

    // 14b. Large Mechanical Rotating Blade (64x64)
    if (!scene.textures.exists(TEXTURE_KEYS.BLADE_LARGE)) {
      const [c, ctx] = makeCanvas(64, 64, TEXTURE_KEYS.BLADE_LARGE);
      ctx.translate(32, 32);
      ctx.fillStyle = "#dbe4f5";
      for (let i = 0; i < 12; i++) {
        ctx.save();
        ctx.rotate((i * Math.PI) / 6);
        ctx.beginPath();
        ctx.moveTo(-4.5, -20);
        ctx.lineTo(1, -31);
        ctx.lineTo(5, -20);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
      ctx.fillStyle = "#5c202b";
      ctx.beginPath();
      ctx.arc(0, 0, 19, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#f5c351";
      ctx.lineWidth = 2.2;
      ctx.stroke();
      ctx.fillStyle = "#ff5c6c";
      ctx.beginPath();
      ctx.arc(0, 0, 7, 0, Math.PI * 2);
      ctx.fill();
      registerCanvas(scene, TEXTURE_KEYS.BLADE_LARGE, c);
    }

    // 15. Spikes (40x22)
    if (!scene.textures.exists(TEXTURE_KEYS.SPIKES)) {
      const [c, ctx] = makeCanvas(40, 22, TEXTURE_KEYS.SPIKES);
      ctx.fillStyle = "#3a3f54";
      ctx.fillRect(0, 17, 40, 5);
      for (let x = 2; x < 38; x += 12) {
        const g = ctx.createLinearGradient(x, 2, x + 10, 17);
        g.addColorStop(0, "#ffe0b2");
        g.addColorStop(1, "#b54b58");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(x, 17);
        ctx.lineTo(x + 5, 1);
        ctx.lineTo(x + 10, 17);
        ctx.closePath();
        ctx.fill();
      }
      registerCanvas(scene, TEXTURE_KEYS.SPIKES, c);
    }

    // 16. Ancient Energy Crystals (32x36): Blue, Rare Gold, Hidden
    function makeCrystal(key, cTop, cMid, cBot, edgeColor) {
      if (scene.textures.exists(key)) return;
      const [c, ctx] = makeCanvas(32, 36, key);
      const g = ctx.createLinearGradient(6, 2, 26, 34);
      g.addColorStop(0, cTop);
      g.addColorStop(0.5, cMid);
      g.addColorStop(1, cBot);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(16, 2);
      ctx.lineTo(28, 15);
      ctx.lineTo(16, 34);
      ctx.lineTo(4, 15);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = edgeColor;
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.fillStyle = "rgba(255,255,255,0.65)";
      ctx.beginPath();
      ctx.moveTo(16, 5);
      ctx.lineTo(21, 15);
      ctx.lineTo(16, 22);
      ctx.lineTo(11, 15);
      ctx.closePath();
      ctx.fill();
      registerCanvas(scene, key, c);
    }
    makeCrystal(TEXTURE_KEYS.CRYSTAL, "#c8fbff", "#33d6ff", "#1c66b8", "#ffffff");
    makeCrystal(TEXTURE_KEYS.CRYSTAL_GOLD, "#fff9d2", "#ffd24c", "#b86b0c", "#fff5b8");
    makeCrystal(TEXTURE_KEYS.CRYSTAL_HIDDEN, "#f2dbff", "#b56bff", "#472185", "#e8c8ff");

    // 17. Checkpoints
    makeCheckpoint(scene, TEXTURE_KEYS.CHECKPOINT_OFF, false);
    makeCheckpoint(scene, TEXTURE_KEYS.CHECKPOINT_ON, true);

    // 18. Astrolabe Exit Portal (72x96)
    if (!scene.textures.exists(TEXTURE_KEYS.PORTAL)) {
      const [c, ctx] = makeCanvas(72, 96, TEXTURE_KEYS.PORTAL);
      ctx.fillStyle = "#48516e";
      ctx.beginPath();
      ctx.arc(36, 40, 32, Math.PI, 0);
      ctx.lineTo(68, 96);
      ctx.lineTo(4, 96);
      ctx.closePath();
      ctx.fill();

      const pg = ctx.createRadialGradient(36, 52, 3, 36, 52, 26);
      pg.addColorStop(0, "#ffffff");
      pg.addColorStop(0.35, "#7ae9ff");
      pg.addColorStop(0.75, "#9c5bff");
      pg.addColorStop(1, "#181433");
      ctx.fillStyle = pg;
      ctx.beginPath();
      ctx.ellipse(36, 54, 22, 34, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = "#f5c351";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(36, 54, 24, 36, 0, 0, Math.PI * 2);
      ctx.stroke();
      registerCanvas(scene, TEXTURE_KEYS.PORTAL, c);
    }

    // 19. Soft Particle Glow (16x16)
    if (!scene.textures.exists(TEXTURE_KEYS.PARTICLE_GLOW)) {
      const [c, ctx] = makeCanvas(16, 16, TEXTURE_KEYS.PARTICLE_GLOW);
      const g = ctx.createRadialGradient(8, 8, 1, 8, 8, 8);
      g.addColorStop(0, "rgba(255,255,255,1)");
      g.addColorStop(0.4, "rgba(255,255,255,0.65)");
      g.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 16, 16);
      registerCanvas(scene, TEXTURE_KEYS.PARTICLE_GLOW, c);
    }

    // 20. Gravity Switch Obelisk (44x44)
    if (!scene.textures.exists(TEXTURE_KEYS.GRAVITY_SWITCH)) {
      const [c, ctx] = makeCanvas(44, 44, TEXTURE_KEYS.GRAVITY_SWITCH);
      ctx.translate(22, 22);

      // Outer bronze-cyan ring
      ctx.fillStyle = "rgba(18, 28, 56, 0.9)";
      ctx.beginPath();
      ctx.arc(0, 0, 18, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#7ae9ff";
      ctx.lineWidth = 2.4;
      ctx.stroke();

      // Inner gold astrolabe ring
      ctx.strokeStyle = "#f5c351";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(0, 0, 12, 0, Math.PI * 2);
      ctx.stroke();

      // Directional arrow pointing down by default (rotated per switch dir)
      ctx.fillStyle = "#e8fbff";
      ctx.beginPath();
      ctx.moveTo(0, 11);
      ctx.lineTo(-7, 1);
      ctx.lineTo(-3, 1);
      ctx.lineTo(-3, -10);
      ctx.lineTo(3, -10);
      ctx.lineTo(3, 1);
      ctx.lineTo(7, 1);
      ctx.closePath();
      ctx.fill();

      registerCanvas(scene, TEXTURE_KEYS.GRAVITY_SWITCH, c);
    }

    // 21. Laser Emitter Housing (38x38, nozzle points +X / angle 0)
    if (!scene.textures.exists(TEXTURE_KEYS.LASER_EMITTER)) {
      const [c, ctx] = makeCanvas(38, 38, TEXTURE_KEYS.LASER_EMITTER);
      ctx.translate(19, 19);

      // Bronze octagonal base
      ctx.fillStyle = "#2b3248";
      ctx.strokeStyle = "#f5c351";
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      drawRoundedRect(ctx, -14, -14, 26, 28, 6);
      ctx.fill();
      ctx.stroke();

      // Focusing nozzle pointing right
      ctx.fillStyle = "#485478";
      ctx.fillRect(6, -8, 12, 16);
      ctx.strokeStyle = "#ffd97d";
      ctx.lineWidth = 1.6;
      ctx.strokeRect(6, -8, 12, 16);

      // Crystal core
      const lg = ctx.createRadialGradient(-2, 0, 1, -2, 0, 8);
      lg.addColorStop(0, "#ffffff");
      lg.addColorStop(0.5, "#ff5c7c");
      lg.addColorStop(1, "#70142e");
      ctx.fillStyle = lg;
      ctx.beginPath();
      ctx.arc(-2, 0, 7, 0, Math.PI * 2);
      ctx.fill();

      // Emitter aperture tip
      ctx.fillStyle = "#ff8fa3";
      ctx.fillRect(15, -5, 4, 10);

      registerCanvas(scene, TEXTURE_KEYS.LASER_EMITTER, c);
    }

    // 22. Reflective Mirror Pedestal (46x46, reflective surface lies horizontally at angle 0)
    if (!scene.textures.exists(TEXTURE_KEYS.LASER_MIRROR)) {
      const [c, ctx] = makeCanvas(46, 46, TEXTURE_KEYS.LASER_MIRROR);
      ctx.translate(23, 23);

      // Subtle outer astrolabe ring
      ctx.strokeStyle = "rgba(245, 195, 81, 0.55)";
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(0, 0, 19, 0, Math.PI * 2);
      ctx.stroke();

      // Bronze clamp backing
      ctx.fillStyle = "#5c4824";
      ctx.beginPath();
      drawRoundedRect(ctx, -18, -5, 36, 10, 4);
      ctx.fill();

      // Reflective silver-cyan prism blade
      const mg = ctx.createLinearGradient(-18, 0, 18, 0);
      mg.addColorStop(0, "#6de5ff");
      mg.addColorStop(0.5, "#ffffff");
      mg.addColorStop(1, "#6de5ff");
      ctx.fillStyle = mg;
      ctx.fillRect(-17, -2.5, 34, 5);

      // Gold end caps
      ctx.fillStyle = "#f5c351";
      ctx.fillRect(-19, -5, 4, 10);
      ctx.fillRect(15, -5, 4, 10);

      registerCanvas(scene, TEXTURE_KEYS.LASER_MIRROR, c);
    }

    // 23. Laser Receiver Crystal Node (36x36)
    if (!scene.textures.exists(TEXTURE_KEYS.LASER_RECEIVER)) {
      const [c, ctx] = makeCanvas(36, 36, TEXTURE_KEYS.LASER_RECEIVER);
      ctx.translate(18, 18);

      ctx.fillStyle = "#19263a";
      ctx.strokeStyle = "#f5c351";
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(0, 0, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.strokeStyle = "#72f2ff";
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(0, 0, 9, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = "#88ecff";
      ctx.beginPath();
      ctx.moveTo(0, -6);
      ctx.lineTo(6, 0);
      ctx.lineTo(0, 6);
      ctx.lineTo(-6, 0);
      ctx.closePath();
      ctx.fill();

      registerCanvas(scene, TEXTURE_KEYS.LASER_RECEIVER, c);
    }

    // 24. Laser Activation Switch (off / on) & Laser-Powered Door
    [
      [TEXTURE_KEYS.LASER_SWITCH_OFF, false],
      [TEXTURE_KEYS.LASER_SWITCH_ON, true],
    ].forEach(([key, active]) => {
      if (scene.textures.exists(key)) return;
      const [c, ctx] = makeCanvas(36, 36, key);
      ctx.translate(18, 18);
      ctx.fillStyle = "#1c2238";
      ctx.strokeStyle = active ? "#6dffb8" : "#ff6884";
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      drawRoundedRect(ctx, -12, -12, 24, 24, 6);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = active ? "#6dffb8" : "#ff6884";
      ctx.beginPath();
      ctx.arc(0, 0, 6, 0, Math.PI * 2);
      ctx.fill();

      registerCanvas(scene, key, c);
    });

    if (!scene.textures.exists(TEXTURE_KEYS.LASER_DOOR)) {
      makeDoor(scene, TEXTURE_KEYS.LASER_DOOR, "#16293d", "#2a4e6e", "#ff6884", "⚡");
    }

    // 25. Patrolling Mechanical Sentinel Spritesheet (4 frames x 38x38)
    if (!scene.textures.exists(TEXTURE_KEYS.ENEMY_PATROL)) {
      const [c, ctx] = makeCanvas(38 * 4, 38, TEXTURE_KEYS.ENEMY_PATROL);
      for (let i = 0; i < 4; i++) {
        ctx.save();
        ctx.translate(i * 38 + 19, 19);
        const bob = i % 2 === 0 ? -1 : 1;
        // Bronze tread legs
        const stride = Math.sin((i * Math.PI) / 2) * 5;
        ctx.strokeStyle = "#d99b38";
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.moveTo(-6, 7);
        ctx.lineTo(-7 + stride, 16);
        ctx.moveTo(6, 7);
        ctx.lineTo(7 - stride, 16);
        ctx.stroke();

        // Chassis body
        ctx.fillStyle = "#313b59";
        ctx.strokeStyle = "#f5c351";
        ctx.lineWidth = 2;
        ctx.beginPath();
        drawRoundedRect(ctx, -13, -11 + bob, 26, 19, 6);
        ctx.fill();
        ctx.stroke();

        // Rotating side gear
        ctx.save();
        ctx.translate(-8, -1 + bob);
        ctx.rotate((i * Math.PI) / 4);
        ctx.fillStyle = "#b58134";
        ctx.fillRect(-4, -1.5, 8, 3);
        ctx.fillRect(-1.5, -4, 3, 8);
        ctx.restore();

        // Crimson optical visor
        ctx.fillStyle = "#161a2b";
        ctx.fillRect(-2, -6 + bob, 13, 6);
        ctx.fillStyle = i % 2 === 0 ? "#ff5277" : "#ff859d";
        ctx.fillRect(4, -5 + bob, 5, 4);
        ctx.restore();
      }
      scene.textures.addSpriteSheet(TEXTURE_KEYS.ENEMY_PATROL, c, { frameWidth: 38, frameHeight: 38 });
    }

    // 26. Flying Mechanical Drone Spritesheet (4 frames x 40x34)
    if (!scene.textures.exists(TEXTURE_KEYS.ENEMY_FLYER)) {
      const [c, ctx] = makeCanvas(40 * 4, 34, TEXTURE_KEYS.ENEMY_FLYER);
      const wingAngles = [-0.45, -0.1, 0.4, 0.05];
      for (let i = 0; i < 4; i++) {
        ctx.save();
        ctx.translate(i * 40 + 20, 17);
        const wingA = wingAngles[i];
        // Wings
        [-1, 1].forEach((side) => {
          ctx.save();
          ctx.translate(side * 8, -3);
          ctx.rotate(side * wingA);
          ctx.fillStyle = "#a37b36";
          ctx.strokeStyle = "#f5c351";
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.ellipse(side * 7, 0, 8, 3.2, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        });

        // Core sphere
        ctx.fillStyle = "#26314d";
        ctx.strokeStyle = "#72f2ff";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 1, 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Eye lens
        ctx.fillStyle = i % 2 === 0 ? "#ff4d6d" : "#ff9b54";
        ctx.beginPath();
        ctx.arc(0, 2, 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.arc(-1, 0.5, 1.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      scene.textures.addSpriteSheet(TEXTURE_KEYS.ENEMY_FLYER, c, { frameWidth: 40, frameHeight: 34 });
    }

    // 27. Stationary Laser Turret Enemy Spritesheet (4 frames x 38x38)
    if (!scene.textures.exists(TEXTURE_KEYS.ENEMY_TURRET)) {
      const [c, ctx] = makeCanvas(38 * 4, 38, TEXTURE_KEYS.ENEMY_TURRET);
      for (let i = 0; i < 4; i++) {
        ctx.save();
        ctx.translate(i * 38 + 19, 19);
        // Pedestal base
        ctx.fillStyle = "#3c435c";
        ctx.fillRect(-13, 8, 26, 8);
        ctx.strokeStyle = "#f5c351";
        ctx.lineWidth = 1.8;
        ctx.strokeRect(-13, 8, 26, 8);

        // Turret head
        ctx.fillStyle = "#283047";
        ctx.beginPath();
        drawRoundedRect(ctx, -11, -10, 20, 18, 5);
        ctx.fill();
        ctx.stroke();

        // Cannon barrel facing +X
        ctx.fillStyle = "#5a688c";
        ctx.fillRect(6, -5, 11, 10);
        ctx.strokeStyle = "#ffd97d";
        ctx.strokeRect(6, -5, 11, 10);

        // Pulsing core
        ctx.fillStyle = i % 2 === 0 ? "#ff4b6e" : "#ff8fa3";
        ctx.beginPath();
        ctx.arc(-1, -1, 4.5 + (i % 2) * 0.7, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      scene.textures.addSpriteSheet(TEXTURE_KEYS.ENEMY_TURRET, c, { frameWidth: 38, frameHeight: 38 });
    }
  },
};
