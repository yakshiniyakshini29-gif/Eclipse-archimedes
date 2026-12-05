/**
 * Procedural 2D Canvas Texture & Spritesheet Generator for Eclipse Archimedes.
 * Produces Ancient Greek temple architecture, Archimedes spritesheet, gears, crystals, and FX.
 */
(function (global) {
  function makeCanvas(w, h) {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    return [c, c.getContext("2d")];
  }

  function registerCanvas(scene, key, canvas) {
    if (scene.textures.exists(key)) return;
    scene.textures.addCanvas(key, canvas);
  }

  function drawArchimedesFrame(ctx, ox, oy, pose) {
    ctx.save();
    ctx.translate(ox, oy);

    const bob = pose === "idle2" ? 1 : pose === "run1" || pose === "run3" ? -1.5 : 0;
    const legA =
      pose === "run1" ? -7 : pose === "run2" ? -2 : pose === "run3" ? 7 : pose === "run4" ? 2 : pose === "jump" ? -5 : 0;
    const legB =
      pose === "run1" ? 7 : pose === "run2" ? 2 : pose === "run3" ? -7 : pose === "run4" ? -2 : pose === "jump" ? 6 : 0;

    // Subtle ground shadow reference inside sprite not needed; draw flowing scarf behind
    ctx.fillStyle = "#c93b4b";
    ctx.beginPath();
    ctx.moveTo(15, 22 + bob);
    const scarfSwing = pose.startsWith("run") ? -9 : pose === "jump" ? -6 : -3;
    ctx.quadraticCurveTo(6 + scarfSwing, 26 + bob, 5 + scarfSwing, 37 + bob);
    ctx.lineTo(13, 34 + bob);
    ctx.closePath();
    ctx.fill();

    // Legs / Sandals
    ctx.strokeStyle = "#d9a97c";
    ctx.lineWidth = 4;
    ctx.lineCap = "round";
    // Back leg
    ctx.beginPath();
    ctx.moveTo(20, 39 + bob);
    ctx.lineTo(19 + legB * 0.65, 50 + (pose === "jump" ? -3 : 0));
    ctx.stroke();
    // Front leg
    ctx.beginPath();
    ctx.moveTo(24, 39 + bob);
    ctx.lineTo(25 + legA * 0.65, 50 + (pose === "jump" ? -5 : 0));
    ctx.stroke();

    // Sandal straps
    ctx.fillStyle = "#8a5a2b";
    ctx.fillRect(16 + legB * 0.65, 48 + (pose === "jump" ? -3 : 0), 7, 4);
    ctx.fillRect(22 + legA * 0.65, 48 + (pose === "jump" ? -5 : 0), 7, 4);

    // Greek Chiton Tunic
    const tunicGrad = ctx.createLinearGradient(14, 18 + bob, 30, 41 + bob);
    tunicGrad.addColorStop(0, "#f5efe0");
    tunicGrad.addColorStop(1, "#cbd5e8");
    ctx.fillStyle = tunicGrad;
    ctx.beginPath();
    ctx.roundRect(14, 19 + bob, 16, 22, 4);
    ctx.fill();

    // Gold/Blue sash & belt
    ctx.fillStyle = "#29528a";
    ctx.fillRect(14, 30 + bob, 16, 4);
    ctx.fillStyle = "#f5c351";
    ctx.fillRect(14, 31 + bob, 16, 2);

    // Bronze Pauldron (shoulder armor)
    ctx.fillStyle = "#d99b38";
    ctx.beginPath();
    ctx.arc(22, 21 + bob, 6, Math.PI, 0);
    ctx.fill();

    // Head
    ctx.fillStyle = "#f1c29b";
    ctx.beginPath();
    ctx.arc(22, 12 + bob, 7.2, 0, Math.PI * 2);
    ctx.fill();

    // Hair & Explorer Beard/Trim
    ctx.fillStyle = "#4b2e21";
    ctx.beginPath();
    ctx.arc(21.5, 10 + bob, 7.4, Math.PI * 0.9, Math.PI * 2.05);
    ctx.fill();

    // Brass Inventor Goggles on forehead
    ctx.fillStyle = "#d99b38";
    ctx.fillRect(16, 6 + bob, 12, 4);
    ctx.fillStyle = "#7ae9ff";
    ctx.fillRect(18, 6.8 + bob, 3.5, 2.4);
    ctx.fillRect(23, 6.8 + bob, 3.5, 2.4);

    // Eye
    ctx.fillStyle = "#1b1d2e";
    ctx.fillRect(25, 11 + bob, 2, 2.5);

    // Front Arm + Brass Astrolabe Staff / Lantern
    const armReach = pose === "interact" ? 7 : pose.startsWith("run") ? legB * 0.35 : 0;
    ctx.strokeStyle = "#e8b68c";
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(22, 23 + bob);
    ctx.lineTo(28 + armReach, 30 + bob);
    ctx.stroke();

    // Glowing Astrolabe Orb held in hand
    ctx.fillStyle = "#f5c351";
    ctx.beginPath();
    ctx.arc(30 + armReach, 30 + bob, 3.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#7ae9ff";
    ctx.beginPath();
    ctx.arc(30 + armReach, 30 + bob, 1.7, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  function generateAll(scene) {
    if (scene.textures.exists("stone_block")) return;

    // 1. Archimedes Player Spritesheet (8 frames, 44x56)
    {
      const [c, ctx] = makeCanvas(44 * 8, 56);
      const poses = ["idle1", "idle2", "run1", "run2", "run3", "run4", "jump", "interact"];
      poses.forEach((p, idx) => drawArchimedesFrame(ctx, idx * 44, 0, p));
      scene.textures.addSpriteSheet("player", c, { frameWidth: 44, frameHeight: 56 });
    }

    // 2. Stone Block (40x40) - Greek carved temple stone
    {
      const [c, ctx] = makeCanvas(40, 40);
      const g = ctx.createLinearGradient(0, 0, 0, 40);
      g.addColorStop(0, "#4f5978");
      g.addColorStop(1, "#2c334a");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 40, 40);

      // Top marble trim
      ctx.fillStyle = "#7c88ab";
      ctx.fillRect(0, 0, 40, 5);
      // Greek meander motif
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
      registerCanvas(scene, "stone_block", c);
    }

    // 3. Background Doric Pillar (64x240)
    {
      const [c, ctx] = makeCanvas(64, 240);
      const g = ctx.createLinearGradient(8, 0, 56, 0);
      g.addColorStop(0, "#1c2238");
      g.addColorStop(0.5, "#343e61");
      g.addColorStop(1, "#181d30");
      ctx.fillStyle = g;
      ctx.fillRect(10, 18, 44, 204);
      // Fluting lines
      ctx.strokeStyle = "rgba(10, 13, 25, 0.45)";
      ctx.lineWidth = 2;
      for (let x = 18; x <= 46; x += 7) {
        ctx.beginPath();
        ctx.moveTo(x, 20);
        ctx.lineTo(x, 220);
        ctx.stroke();
      }
      // Capital & Base
      ctx.fillStyle = "#414c75";
      ctx.fillRect(2, 0, 60, 18);
      ctx.fillRect(4, 222, 56, 18);
      registerCanvas(scene, "pillar_bg", c);
    }

    // 4. Solar Platform (120x24)
    {
      const [c, ctx] = makeCanvas(120, 24);
      const g = ctx.createLinearGradient(0, 0, 120, 0);
      g.addColorStop(0, "#b86d14");
      g.addColorStop(0.5, "#ffcf5c");
      g.addColorStop(1, "#b86d14");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.roundRect(1, 2, 118, 20, 6);
      ctx.fill();
      ctx.strokeStyle = "#fff1b8";
      ctx.lineWidth = 2;
      ctx.stroke();
      // Sun emblems
      ctx.fillStyle = "#703c04";
      [24, 60, 96].forEach((cx) => {
        ctx.beginPath();
        ctx.arc(cx, 12, 4.5, 0, Math.PI * 2);
        ctx.fill();
      });
      registerCanvas(scene, "sun_platform", c);
    }

    // 5. Moon Platform (120x24)
    {
      const [c, ctx] = makeCanvas(120, 24);
      const g = ctx.createLinearGradient(0, 0, 120, 0);
      g.addColorStop(0, "#35538a");
      g.addColorStop(0.5, "#a7dcff");
      g.addColorStop(1, "#35538a");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.roundRect(1, 2, 118, 20, 6);
      ctx.fill();
      ctx.strokeStyle = "#e2f4ff";
      ctx.lineWidth = 2;
      ctx.stroke();
      // Crescent symbols
      ctx.fillStyle = "#1b2c4d";
      [24, 60, 96].forEach((cx) => {
        ctx.beginPath();
        ctx.arc(cx, 12, 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#a7dcff";
        ctx.beginPath();
        ctx.arc(cx + 2, 11, 3.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#1b2c4d";
      });
      registerCanvas(scene, "moon_platform", c);
    }

    // 6. Doors: mech_door, sun_door, eclipse_door (32x120)
    function makeDoor(key, c1, c2, badgeColor, symbol) {
      const [c, ctx] = makeCanvas(32, 120);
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
      }
      registerCanvas(scene, key, c);
    }
    makeDoor("mech_door", "#4a3828", "#8f6e48", "#f5c351", "sun");
    makeDoor("sun_door", "#8a4d0c", "#f5c351", "#fff0a8", "sun");
    makeDoor("eclipse_door", "#381c5c", "#9855e8", "#ffe48f", "eclipse");

    // 7. Pushable Brass-Stone Crate (40x40)
    {
      const [c, ctx] = makeCanvas(40, 40);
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
      registerCanvas(scene, "push_block", c);
    }

    // 8. Moon-Bound Gravity Block (40x40)
    {
      const [c, ctx] = makeCanvas(40, 40);
      const g = ctx.createLinearGradient(0, 0, 40, 40);
      g.addColorStop(0, "#243b6b");
      g.addColorStop(1, "#131e38");
      ctx.fillStyle = g;
      ctx.fillRect(1, 1, 38, 38);
      ctx.strokeStyle = "#9fd7ff";
      ctx.lineWidth = 3;
      ctx.strokeRect(2.5, 2.5, 35, 35);
      // Glowing crescent rune
      ctx.fillStyle = "#bce6ff";
      ctx.beginPath();
      ctx.arc(20, 20, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#192a4f";
      ctx.beginPath();
      ctx.arc(24, 18, 7.5, 0, Math.PI * 2);
      ctx.fill();
      registerCanvas(scene, "gravity_block", c);
    }

    // 9. Falling Cracked Block (48x28)
    {
      const [c, ctx] = makeCanvas(48, 28);
      ctx.fillStyle = "#6e5a4f";
      ctx.beginPath();
      ctx.roundRect(1, 1, 46, 26, 4);
      ctx.fill();
      ctx.strokeStyle = "#b09887";
      ctx.lineWidth = 2;
      ctx.stroke();
      // Cracks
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
      registerCanvas(scene, "falling_block", c);
    }

    // 10. Levers (40x40)
    function makeLever(key, active) {
      const [c, ctx] = makeCanvas(40, 40);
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
    makeLever("lever_off", false);
    makeLever("lever_on", true);

    // 11. Pressure Plates (48x16)
    function makePlate(key, down) {
      const [c, ctx] = makeCanvas(48, 16);
      ctx.fillStyle = "#3c4359";
      ctx.fillRect(2, 10, 44, 6);
      ctx.fillStyle = down ? "#7ae9ff" : "#f5c351";
      ctx.fillRect(6, down ? 7 : 3, 36, 6);
      registerCanvas(scene, key, c);
    }
    makePlate("plate_up", false);
    makePlate("plate_down", true);

    // 12. Eclipse Altar (48x56)
    {
      const [c, ctx] = makeCanvas(48, 56);
      ctx.fillStyle = "#3a3154";
      ctx.fillRect(10, 34, 28, 22);
      ctx.fillStyle = "#f5c351";
      ctx.fillRect(6, 30, 36, 6);
      // Rings
      ctx.strokeStyle = "#d69eff";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(24, 18, 13, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = "#ffe58f";
      ctx.beginPath();
      ctx.arc(24, 18, 6, 0, Math.PI * 2);
      ctx.fill();
      registerCanvas(scene, "eclipse_altar", c);
    }

    // 13. Ancient Gears (84x84 & 48x48)
    function makeGear(key, size, teeth, color) {
      const [c, ctx] = makeCanvas(size, size);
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
    makeGear("gear_large", 84, 10, "#b8822e");
    makeGear("gear_small", 48, 8, "#d49b3d");

    // 14. Saw-Gear Moving Trap (44x44)
    {
      const [c, ctx] = makeCanvas(44, 44);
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
      registerCanvas(scene, "saw_trap", c);
    }

    // 15. Spikes (40x22)
    {
      const [c, ctx] = makeCanvas(40, 22);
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
      registerCanvas(scene, "spikes", c);
    }

    // 16. Ancient Energy Crystal (32x36)
    {
      const [c, ctx] = makeCanvas(32, 36);
      const g = ctx.createLinearGradient(6, 2, 26, 34);
      g.addColorStop(0, "#c8fbff");
      g.addColorStop(0.5, "#33d6ff");
      g.addColorStop(1, "#1c66b8");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(16, 2);
      ctx.lineTo(28, 15);
      ctx.lineTo(16, 34);
      ctx.lineTo(4, 15);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = "#ffffff";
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
      registerCanvas(scene, "crystal", c);
    }

    // 17. Checkpoints (36x56)
    function makeCheckpoint(key, lit) {
      const [c, ctx] = makeCanvas(36, 56);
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
    makeCheckpoint("checkpoint_off", false);
    makeCheckpoint("checkpoint_on", true);

    // 18. Astrolabe Exit Portal (72x96)
    {
      const [c, ctx] = makeCanvas(72, 96);
      // Stone arch
      ctx.fillStyle = "#48516e";
      ctx.beginPath();
      ctx.arc(36, 40, 32, Math.PI, 0);
      ctx.lineTo(68, 96);
      ctx.lineTo(4, 96);
      ctx.closePath();
      ctx.fill();

      // Swirling core
      const pg = ctx.createRadialGradient(36, 52, 3, 36, 52, 26);
      pg.addColorStop(0, "#ffffff");
      pg.addColorStop(0.35, "#7ae9ff");
      pg.addColorStop(0.75, "#9c5bff");
      pg.addColorStop(1, "#181433");
      ctx.fillStyle = pg;
      ctx.beginPath();
      ctx.ellipse(36, 54, 22, 34, 0, 0, Math.PI * 2);
      ctx.fill();

      // Gold astrolabe rings
      ctx.strokeStyle = "#f5c351";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(36, 54, 24, 36, 0, 0, Math.PI * 2);
      ctx.stroke();
      registerCanvas(scene, "portal", c);
    }

    // 19. Soft Particle Glow (16x16)
    {
      const [c, ctx] = makeCanvas(16, 16);
      const g = ctx.createRadialGradient(8, 8, 1, 8, 8, 8);
      g.addColorStop(0, "rgba(255,255,255,1)");
      g.addColorStop(0.4, "rgba(255,255,255,0.65)");
      g.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 16, 16);
      registerCanvas(scene, "particle_glow", c);
    }
  }

  global.TextureFactory = { generateAll };
})(window);
