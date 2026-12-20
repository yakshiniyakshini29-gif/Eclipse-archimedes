/**
 * Level Geometry, Background & Entity Builder for GameScene.
 * Constructs all temple solids, celestial platforms, blocks, switches, hazards, pickups, and portal.
 */
import { GRAVITY_DEFS, TEXTURE_KEYS, THEME_PALETTES } from "../config/constants.js";
import { CrystalSystem } from "../entities/CrystalSystem.js";
import { EnemyHazards } from "../entities/Enemies.js";
import { MechanicalEnemies } from "../entities/MechanicalEnemies.js";
import { GearPuzzleSystem } from "../puzzles/GearPuzzleSystem.js";
import { LaserPuzzleSystem } from "../puzzles/LaserPuzzleSystem.js";
import { MechanismSystem } from "../puzzles/MechanismSystem.js";

export const LevelBuilder = {
  buildBackground(scene, levelData) {
    const w = levelData.width;
    const h = levelData.height;
    const palette = THEME_PALETTES[levelData.theme] || THEME_PALETTES.sun;

    const sky = scene.add.graphics().setDepth(-20);
    sky.fillGradientStyle(palette.skyTop, palette.skyTop, palette.skyBottom, palette.skyBottom, 1);
    sky.fillRect(0, 0, w, h);

    const celestialDisc = scene.add
      .circle(w * 0.25, 160, 82, palette.orbColor, 0.14)
      .setScrollFactor(0.18)
      .setDepth(-18);

    const celestialRing = scene.add
      .circle(w * 0.25, 160, 108)
      .setStrokeStyle(2, palette.orbColor, 0.22)
      .setScrollFactor(0.18)
      .setDepth(-18);

    for (let px = 180; px < w; px += 340) {
      scene.add
        .image(px, h - 220, TEXTURE_KEYS.PILLAR_BG)
        .setAlpha(0.28)
        .setScale(1.3)
        .setDepth(-12)
        .setScrollFactor(0.7);
    }

    const gears = (levelData.gearsBg || []).map((g) => {
      const key = g.size === "small" ? TEXTURE_KEYS.GEAR_SMALL : TEXTURE_KEYS.GEAR_LARGE;
      const sp = scene.add.image(g.x, g.y, key).setAlpha(0.32).setDepth(-8);
      sp._dir = g.dir || 1;
      return sp;
    });

    const modeTintOverlay = scene.add
      .rectangle(0, 0, 4000, 4000, 0xf5c351, 0)
      .setOrigin(0)
      .setScrollFactor(0)
      .setDepth(25);

    // Ambient directional gravity stream particles (screen-space)
    const gravityStreams = [];
    for (let i = 0; i < 16; i++) {
      const st = scene.add
        .rectangle(
          Phaser.Math.Between(0, 1400),
          Phaser.Math.Between(0, 900),
          3,
          18,
          0xf5c351,
          0.16
        )
        .setScrollFactor(0)
        .setDepth(-4);
      st._speed = Phaser.Math.FloatBetween(110, 210);
      gravityStreams.push(st);
    }

    // Suspended Chronos Time Distortion Motes (screen-space, visible during slow-mo)
    const timeMotes = [];
    for (let i = 0; i < 20; i++) {
      const tm = scene.add
        .image(
          Phaser.Math.Between(0, 1400),
          Phaser.Math.Between(0, 900),
          TEXTURE_KEYS.PARTICLE_GLOW
        )
        .setScrollFactor(0)
        .setDepth(24)
        .setTint(i % 2 === 0 ? 0x72e0ff : 0xc887ff)
        .setScale(Phaser.Math.FloatBetween(0.45, 1.1))
        .setAlpha(0);
      tm._vx = Phaser.Math.FloatBetween(-14, 14);
      tm._vy = Phaser.Math.FloatBetween(-18, -6);
      tm._phase = Phaser.Math.FloatBetween(0, Math.PI * 2);
      timeMotes.push(tm);
    }

    return { celestialDisc, celestialRing, gears, modeTintOverlay, gravityStreams, timeMotes };
  },

  buildWorld(scene, levelData, signalStates) {
    const world = {
      solidsGroup: scene.physics.add.staticGroup(),
      sunPlatforms: [],
      moonPlatforms: [],
      disappearingPlatforms: [],
      rotatingPlatforms: [],
      oneWayPlatforms: [],
      movingPlatforms: [],
      fallingBlocks: [],
      pushBlocks: scene.physics.add.group(),
      gravityBlocks: scene.physics.add.group(),
      doors: [],
      levers: [],
      plates: [],
      energySwitches: [],
      multiMechanisms: [],
      altars: [],
      gravitySwitches: [],
      gearPuzzles: [],
      spikesGroup: scene.physics.add.staticGroup(),
      movingSpikes: [],
      timedSpikes: [],
      saws: [],
      checkpoints: [],
      crystals: [],
      portal: null,
      portalGlow: null,
    };

    // 1. Solid Carved Temple Stone
    (levelData.solids || []).forEach((s) => {
      const ts = scene.add.tileSprite(s.x + s.w / 2, s.y + s.h / 2, s.w, s.h, TEXTURE_KEYS.STONE_BLOCK);
      scene.physics.add.existing(ts, true);
      ts.body.updateFromGameObject();
      world.solidsGroup.add(ts);
    });

    // 2. Solar Platforms
    (levelData.sunPlatforms || []).forEach((p) => {
      const sp = scene.add.tileSprite(p.x + p.w / 2, p.y + 12, p.w, 24, TEXTURE_KEYS.SUN_PLATFORM).setDepth(4);
      scene.physics.add.existing(sp, true);
      sp.body.updateFromGameObject();
      world.sunPlatforms.push(sp);
    });

    // 3. Moon Platforms & Invisible Pathways
    (levelData.moonPlatforms || []).forEach((p) => {
      const sp = scene.add.tileSprite(p.x + p.w / 2, p.y + 12, p.w, 24, TEXTURE_KEYS.MOON_PLATFORM).setDepth(4);
      scene.physics.add.existing(sp, true);
      sp.body.updateFromGameObject();
      sp._invisibleInSun = !!p.invisible;
      world.moonPlatforms.push(sp);
    });

    // 4. Moving Gear Platforms
    (levelData.movingPlatforms || []).forEach((m) => {
      const tex = m.mode === "moon" ? TEXTURE_KEYS.MOON_PLATFORM : TEXTURE_KEYS.SUN_PLATFORM;
      const mp = scene.add.tileSprite(m.x + m.w / 2, m.y + 12, m.w, 24, tex).setDepth(5);
      scene.physics.add.existing(mp, false);
      mp.body.setImmovable(true);
      mp.body.setAllowGravity(false);
      mp.body.setFriction(0, 0);
      mp._cfg = {
        startX: m.x + m.w / 2,
        startY: m.y + 12,
        toX: m.toX + m.w / 2,
        toY: m.toY + 12,
        speed: m.speed || 100,
        mode: m.mode || "always",
        linkId: m.linkId || null,
        goingToEnd: true,
      };
      world.movingPlatforms.push(mp);
    });

    // 5. Falling Cracked Blocks & Falling Platforms
    [...(levelData.fallingBlocks || []), ...(levelData.fallingPlatforms || [])].forEach((f) => {
      world.fallingBlocks.push(EnemyHazards.createFallingBlock(scene, f));
    });

    // 5b. Disappearing Phase Platforms
    (levelData.disappearingPlatforms || []).forEach((dp, idx) => {
      const w = dp.w || 110;
      const plat = scene.add.tileSprite(dp.x + w / 2, dp.y + 12, w, 24, TEXTURE_KEYS.DISAPPEAR_PLATFORM).setDepth(4);
      scene.physics.add.existing(plat, true);
      plat.body.updateFromGameObject();
      plat._cfg = {
        solidSec: dp.solidSec || 2.1,
        warnSec: dp.warnSec || 0.75,
        offSec: dp.offSec || 1.45,
        timer: dp.phase !== undefined ? dp.phase : (idx % 2) * 1.1,
        state: "solid", // solid | warn | gone
      };
      world.disappearingPlatforms.push(plat);
    });

    // 5c. Rotating Wheel Platforms (orbital horizontal carriages mounted on rotating gear hub)
    (levelData.rotatingPlatforms || []).forEach((rp) => {
      const cx = rp.cx;
      const cy = rp.cy;
      const radius = rp.radius || 82;
      const armCount = Math.max(1, rp.arms || 3);
      const armW = rp.armW || 96;
      const rotSpeed = rp.rotSpeed !== undefined ? rp.rotSpeed : 0.85; // rad/s
      const startAngle = rp.startAngle || 0;

      const hub = scene.add.image(cx, cy, TEXTURE_KEYS.GEAR_MEDIUM).setDepth(2).setTint(0xd8a84e);
      const gfx = scene.add.graphics().setDepth(3);
      const decks = [];

      for (let i = 0; i < armCount; i++) {
        const ang = startAngle + (i * Math.PI * 2) / armCount;
        const px = cx + Math.cos(ang) * radius;
        const py = cy + Math.sin(ang) * radius;
        const deck = scene.add.tileSprite(px, py, armW, 22, TEXTURE_KEYS.ROTATING_PLATFORM).setDepth(5);
        scene.physics.add.existing(deck, false);
        deck.body.setImmovable(true);
        deck.body.setAllowGravity(false);
        deck.body.setFriction(0, 0);
        deck._orbitOffset = (i * Math.PI * 2) / armCount;
        decks.push(deck);
      }

      world.rotatingPlatforms.push({
        cx,
        cy,
        radius,
        rotSpeed,
        angle: startAngle,
        hub,
        gfx,
        decks,
      });
    });

    // 5d. One-Way Pass-Through Platforms
    (levelData.oneWayPlatforms || []).forEach((op) => {
      const w = op.w || 120;
      const plat = scene.add.tileSprite(op.x + w / 2, op.y + 8, w, 16, TEXTURE_KEYS.ONEWAY_PLATFORM).setDepth(4);
      scene.physics.add.existing(plat, true);
      plat.body.updateFromGameObject();
      plat.body.setFriction(0, 0);
      plat._isOneWay = true;
      world.oneWayPlatforms.push(plat);
    });

    // 6. Pushable Crates
    (levelData.pushBlocks || []).forEach((b) => {
      const pb = scene.physics.add.sprite(b.x, b.y, TEXTURE_KEYS.PUSH_BLOCK).setDepth(7);
      pb.body.setSize(38, 38);
      pb.body.setMass(3);
      pb.body.setDragX(1100);
      pb.body.setMaxVelocity(180, 700);
      pb.body.setBounce(0);
      world.pushBlocks.add(pb);
    });

    // 7. Moon-Bound Gravity Blocks
    (levelData.gravityBlocks || []).forEach((g) => {
      const gb = scene.physics.add.sprite(g.x, g.y, TEXTURE_KEYS.GRAVITY_BLOCK).setDepth(7);
      gb.body.setSize(38, 38);
      gb.body.setMass(3);
      gb.body.setDragX(1000);
      gb.body.setMaxVelocity(180, 340);
      gb.body.setBounce(0);
      world.gravityBlocks.add(gb);
    });

    // 8. Levers
    (levelData.levers || []).forEach((lv) => {
      const sp = scene.add.image(lv.x, lv.y, TEXTURE_KEYS.LEVER_OFF).setDepth(3);
      sp._id = lv.id;
      sp._active = false;
      signalStates[lv.id] = false;
      world.levers.push(sp);
    });

    // 9. Pressure Plates (floor or ceiling)
    (levelData.plates || []).forEach((pl) => {
      const sp = scene.add.image(pl.x, pl.y, TEXTURE_KEYS.PLATE_UP).setDepth(3);
      if (pl.ceiling) sp.setFlipY(true);
      sp._id = pl.id;
      sp._ceiling = !!pl.ceiling;
      sp._active = false;
      sp._glow = scene.add.circle(pl.x, pl.y, 16, 0xf5c351, 0.08).setDepth(2);
      signalStates[pl.id] = false;
      world.plates.push(sp);
    });

    // 9b. Energy Switches
    world.energySwitches = MechanismSystem.buildEnergySwitches(scene, levelData.energySwitches, signalStates);

    // 9c. Multi-Switch Mechanisms
    world.multiMechanisms = MechanismSystem.buildMultiMechanisms(scene, levelData.multiMechanisms, signalStates);

    // 10. Eclipse Altars
    (levelData.altars || []).forEach((al) => {
      const sp = scene.add.image(al.x, al.y, TEXTURE_KEYS.ECLIPSE_ALTAR).setDepth(3);
      sp._id = al.id;
      sp._active = false;
      signalStates[al.id] = false;
      world.altars.push(sp);
    });

    // 10b. Gravity Switch Objects (down / up / left / right / cycle)
    (levelData.gravitySwitches || []).forEach((gs) => {
      const dir = gs.dir || "cycle";
      const def = GRAVITY_DEFS[dir] || GRAVITY_DEFS.down;
      const sp = scene.physics.add.sprite(gs.x, gs.y, TEXTURE_KEYS.GRAVITY_SWITCH).setDepth(4);
      sp.body.setAllowGravity(false);
      sp.body.setImmovable(true);
      sp.body.setCircle(18, 4, 4);
      sp.setAngle(dir === "cycle" ? 45 : def.angle);
      sp.setTint(dir === "cycle" ? 0xffe58f : def.streamColor);
      sp._id = gs.id;
      sp._dir = dir;
      sp._baseY = gs.y;
      sp._cooldownUntil = 0;
      world.gravitySwitches.push(sp);
    });
    // 10c. Interactive Mechanical Gear Puzzles
    world.gearPuzzles = GearPuzzleSystem.buildPuzzles(scene, levelData.gearPuzzles, signalStates);

    // 10d. Laser Puzzle System (emitters, switches, reflective mirrors, receivers)
    world.laserSystem = LaserPuzzleSystem.build(scene, levelData, signalStates);

    // 11. Doors
    (levelData.doors || []).forEach((d) => {
      const key =
        d.type === "sun"
          ? TEXTURE_KEYS.SUN_DOOR
          : d.type === "eclipse"
            ? TEXTURE_KEYS.ECLIPSE_DOOR
            : d.type === "laser"
              ? TEXTURE_KEYS.LASER_DOOR
              : d.type === "locked" || d.locked
                ? TEXTURE_KEYS.LOCKED_DOOR
                : d.type === "timed" || (d.timedSec || 0) > 0
                  ? TEXTURE_KEYS.TIMED_DOOR
                  : TEXTURE_KEYS.MECH_DOOR;
      const h = d.h || 120;
      const door = scene.physics.add.sprite(d.x + 16, d.y + h / 2, key).setDepth(6);
      door.setDisplaySize(32, h);
      door.body.setSize(32, h);
      door.body.setImmovable(true);
      door.body.setAllowGravity(false);
      door._cfg = d;
      door._closedY = d.y + h / 2;
      door._openY = d.y - h / 2 + 8;
      door._isOpen = false;
      world.doors.push(door);
    });
    MechanismSystem.decorateDoors(scene, world.doors);

    // 12. Spikes (Floor, Ceiling, Moving, Timed) & 13. Moving Saw-Gear Traps
    (levelData.spikes || []).forEach((sp) => EnemyHazards.createSpikeStrip(world.spikesGroup, sp));
    (levelData.movingSpikes || []).forEach((ms) => world.movingSpikes.push(EnemyHazards.createMovingSpike(scene, ms)));
    (levelData.timedSpikes || []).forEach((ts) => world.timedSpikes.push(EnemyHazards.createTimedSpike(scene, ts)));
    (levelData.saws || []).forEach((sw) => world.saws.push(EnemyHazards.createSawTrap(scene, sw)));

    // 13b. Mechanical Enemies & AI (patrolling, flying, stationary laser turrets)
    world.enemies = MechanicalEnemies.build(scene, levelData.enemies);

    // 14. Checkpoints
    (levelData.checkpoints || []).forEach((cp) => {
      const sp = scene.physics.add.sprite(cp.x, cp.y, TEXTURE_KEYS.CHECKPOINT_OFF).setDepth(3);
      sp.body.setAllowGravity(false);
      sp.body.setImmovable(true);
      sp._lit = false;
      world.checkpoints.push(sp);
    });

    // 15. Ancient Energy Crystals (Blue, Rare Gold, Hidden)
    world.crystals = CrystalSystem.buildCrystals(scene, levelData.id, levelData.crystals);

    // 16. Exit Portal
    const pt = levelData.portal;
    world.portal = scene.physics.add.sprite(pt.x, pt.y, TEXTURE_KEYS.PORTAL).setDepth(3);
    world.portal.body.setAllowGravity(false);
    world.portal.body.setSize(42, 74);
    world.portalGlow = scene.add.circle(pt.x, pt.y, 44, 0x7ae9ff, 0.18).setDepth(2);

    return world;
  },
};
