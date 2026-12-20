/**
 * All 10 progressively challenging levels for Eclipse Archimedes.
 * Coordinates use top-left positioning for solids/platforms/doors and center positioning for pickups/switches/traps.
 * Tile grid unit = 40px. Player max jump height ~128px, safe horizontal gap <= 160px.
 */
export const LEVELS = [
  // =========================================================================
  // LEVEL 1: FORGOTTEN ENTRANCE
  // =========================================================================
  {
    id: 1,
    name: "Forgotten Entrance",
    subtitle: "Awaken inside the sunken chamber",
    theme: "sun",
    width: 2160,
    height: 720,
    startMode: "sun",
    spawn: { x: 100, y: 540 },
    initialToast: "Move with Left/Right & Jump! Collect 3 Crystals and reach the Portal.",
    tutorial: [
      { x: 1180, text: "Step near the Lever and press USE (E) to open the Bronze Gate!" },
    ],
    solids: [
      { x: 0, y: 600, w: 480, h: 120 },
      { x: 360, y: 520, w: 120, h: 80 },
      { x: 600, y: 560, w: 280, h: 160 },
      { x: 880, y: 640, w: 160, h: 80 },
      { x: 1040, y: 560, w: 560, h: 160 },
      { x: 1200, y: 465, w: 120, h: 40 },
      { x: 1360, y: 375, w: 160, h: 40 },
      { x: 1520, y: 200, w: 40, h: 240 },
      { x: 1620, y: 560, w: 540, h: 160 },
      { x: 0, y: 0, w: 40, h: 600 },
      { x: 2120, y: 0, w: 40, h: 560 },
    ],
    spikes: [
      { x: 880, y: 618, count: 4 },
    ],
    levers: [
      { id: "l1_gate", x: 1360, y: 540 },
    ],
    doors: [
      { id: "d1", x: 1520, y: 440, h: 120, type: "mech", linkId: "l1_gate" },
    ],
    checkpoints: [
      { x: 1090, y: 532 },
    ],
    crystals: [
      { x: 420, y: 470, type: "blue" },
      { x: 960, y: 470, type: "hidden" },
      { x: 1440, y: 325, type: "gold" },
    ],
    portal: { x: 1960, y: 512 },
    gearsBg: [
      { x: 540, y: 320, size: "large", dir: 1 },
      { x: 610, y: 360, size: "small", dir: -1 },
      { x: 1540, y: 310, size: "large", dir: 1 },
    ],
  },

  // =========================================================================
  // LEVEL 2: SOLAR CHAMBER
  // =========================================================================
  {
    id: 2,
    name: "Solar Chamber",
    subtitle: "Harness the golden light of Helios",
    theme: "sun",
    width: 2400,
    height: 720,
    startMode: "moon",
    spawn: { x: 100, y: 540 },
    initialToast: "Switch to SUN MODE (Q / Sun button) to solidify golden Solar Platforms!",
    tutorial: [
      { x: 1040, text: "Solar Gear Lifts only move while Sun (or Eclipse) Mode is active!" },
      { x: 1740, text: "Sun Doors open automatically in Sun Mode." },
    ],
    solids: [
      { x: 0, y: 600, w: 400, h: 120 },
      { x: 960, y: 560, w: 200, h: 160 },
      { x: 1360, y: 360, w: 680, h: 40 },
      { x: 1840, y: 80, w: 40, h: 160 },
      { x: 1960, y: 80, w: 40, h: 160 },
      { x: 2040, y: 440, w: 360, h: 280 },
      { x: 0, y: 0, w: 40, h: 600 },
      { x: 2360, y: 0, w: 40, h: 440 },
    ],
    sunPlatforms: [
      { x: 440, y: 540, w: 120 },
      { x: 620, y: 490, w: 120 },
      { x: 800, y: 520, w: 120 },
      { x: 1540, y: 265, w: 120 },
    ],
    movingPlatforms: [
      { x: 1220, y: 560, w: 110, toX: 1220, toY: 360, speed: 95, mode: "sun" },
    ],
    energySwitches: [
      { id: "es2_sun", x: 1760, y: 334, requireMode: "sun", timedReset: true },
    ],
    doors: [
      { id: "d2_sun", x: 1840, y: 240, h: 120, type: "sun" },
      { id: "d2_timed", x: 1960, y: 240, h: 120, type: "timed", timedSec: 6.5, linkId: "es2_sun" },
    ],
    spikes: [
      { x: 1620, y: 338, count: 2 },
    ],
    timedSpikes: [
      { x: 1480, y: 338, count: 2, retractSec: 1.5, warnSec: 0.75, activeSec: 1.4 },
    ],
    checkpoints: [
      { x: 1420, y: 332 },
    ],
    crystals: [
      { x: 680, y: 430, type: "blue" },
      { x: 1600, y: 180, type: "gold" },
      { x: 2120, y: 380, type: "hidden" },
    ],
    portal: { x: 2260, y: 392 },
    gearsBg: [
      { x: 1220, y: 460, size: "large", dir: 1 },
      { x: 1285, y: 420, size: "small", dir: -1 },
      { x: 1860, y: 190, size: "small", dir: 1 },
    ],
  },

  // =========================================================================
  // LEVEL 3: MOONLIGHT PASSAGE
  // =========================================================================
  {
    id: 3,
    name: "Moonlight Passage",
    subtitle: "Reveal paths hidden in shadow",
    theme: "moon",
    width: 2440,
    height: 720,
    startMode: "sun",
    spawn: { x: 100, y: 540 },
    initialToast: "Switch to MOON MODE to reveal hidden Moon Platforms & invisible pathways!",
    solids: [
      { x: 0, y: 600, w: 360, h: 120 },
      { x: 880, y: 560, w: 240, h: 160 },
      { x: 1400, y: 280, w: 280, h: 40 },
      { x: 1240, y: 560, w: 200, h: 160 },
      { x: 2040, y: 520, w: 400, h: 200 },
      { x: 0, y: 0, w: 40, h: 600 },
      { x: 2400, y: 0, w: 40, h: 520 },
    ],
    moonPlatforms: [
      { x: 400, y: 550, w: 120, invisible: false },
      { x: 560, y: 500, w: 120, invisible: true },
      { x: 720, y: 520, w: 120, invisible: true },
      { x: 1140, y: 460, w: 120, invisible: false },
      { x: 1260, y: 370, w: 120, invisible: true },
      { x: 1720, y: 280, w: 120, invisible: true },
      { x: 1880, y: 340, w: 120, invisible: true },
      { x: 1520, y: 540, w: 120, invisible: false },
      { x: 1720, y: 520, w: 120, invisible: true },
      { x: 1880, y: 520, w: 120, invisible: false },
    ],
    spikes: [
      { x: 1280, y: 538, count: 2 },
      { x: 1440, y: 320, count: 3, orientation: "ceiling" },
    ],
    checkpoints: [
      { x: 960, y: 532 },
      { x: 1460, y: 252 },
    ],
    crystals: [
      { x: 620, y: 440, type: "hidden" },
      { x: 1320, y: 310, type: "blue" },
      { x: 1940, y: 270, type: "gold" },
    ],
    portal: { x: 2290, y: 472 },
    gearsBg: [
      { x: 520, y: 300, size: "large", dir: -1 },
      { x: 1520, y: 200, size: "large", dir: 1 },
    ],
  },

  // =========================================================================
  // LEVEL 4: GRAVITY LABORATORY
  // =========================================================================
  {
    id: 4,
    name: "Gravity Laboratory",
    subtitle: "Bend weight to Sun and Moon",
    theme: "twilight",
    width: 2560,
    height: 720,
    startMode: "sun",
    spawn: { x: 100, y: 540 },
    initialToast: "Push stone crates onto Pressure Plates! Silver Moon-Cubes float upward in Moon Mode!",
    tutorial: [
      { x: 1040, text: "Stand near the silver Gravity Cube and switch to MOON MODE to lift it to the ceiling plate!" },
    ],
    solids: [
      { x: 0, y: 600, w: 2560, h: 120 },
      { x: 960, y: 160, w: 480, h: 40 },
      { x: 1500, y: 250, w: 440, h: 40 },
      { x: 760, y: 200, w: 40, h: 280 },
      { x: 1360, y: 200, w: 40, h: 280 },
      { x: 2000, y: 200, w: 40, h: 280 },
      { x: 400, y: 500, w: 160, h: 40 },
      { x: 1660, y: 505, w: 100, h: 95 },
      { x: 0, y: 0, w: 40, h: 600 },
      { x: 2520, y: 0, w: 40, h: 600 },
    ],
    pushBlocks: [
      { x: 340, y: 560 },
    ],
    gravityBlocks: [
      { x: 1120, y: 560 },
      { x: 1560, y: 560 },
    ],
    plates: [
      { id: "p4_1", x: 640, y: 592, ceiling: false },
      { id: "p4_2", x: 1120, y: 208, ceiling: true },
      { id: "p4_3", x: 1880, y: 592, ceiling: false },
    ],
    energySwitches: [
      { id: "es4_moon", x: 1945, y: 574, requireMode: "moon" },
    ],
    multiMechanisms: [
      { id: "mm4_lab", x: 1950, y: 465, links: ["p4_3", "es4_moon"], mode: "all" },
    ],
    gravitySwitches: [
      { id: "gs4_up", x: 1030, y: 556, dir: "up" },
      { id: "gs4_down", x: 1250, y: 230, dir: "down" },
    ],
    doors: [
      { id: "d4_1", x: 760, y: 480, h: 120, type: "mech", linkId: "p4_1" },
      { id: "d4_2", x: 1360, y: 480, h: 120, type: "mech", linkId: "p4_2" },
      { id: "d4_3", x: 2000, y: 480, h: 120, type: "locked", linkId: "mm4_lab" },
    ],
    moonPlatforms: [
      { x: 1410, y: 495, w: 110, invisible: false },
      { x: 1480, y: 410, w: 110, invisible: false },
      { x: 1630, y: 345, w: 220, invisible: false },
    ],
    checkpoints: [
      { x: 920, y: 572 },
      { x: 1460, y: 572 },
    ],
    crystals: [
      { x: 480, y: 450, type: "blue" },
      { x: 1220, y: 260, type: "hidden" },
      { x: 1860, y: 390, type: "gold" },
    ],
    portal: { x: 2350, y: 552 },
    gearsBg: [
      { x: 660, y: 360, size: "large", dir: 1 },
      { x: 1120, y: 360, size: "large", dir: -1 },
      { x: 1880, y: 320, size: "small", dir: 1 },
    ],
  },

  // =========================================================================
  // LEVEL 5: THE GEAR TEMPLE
  // =========================================================================
  {
    id: 5,
    name: "The Gear Temple",
    subtitle: "Awaken the bronze cogworks",
    theme: "sun",
    width: 2800,
    height: 720,
    startMode: "sun",
    spawn: { x: 100, y: 540 },
    initialToast: "Pull levers to power giant gear shuttles and solve meshed gear trains!",
    solids: [
      { x: 0, y: 600, w: 480, h: 120 },
      { x: 280, y: 500, w: 160, h: 40 },
      { x: 1080, y: 520, w: 320, h: 200 },
      { x: 1120, y: 280, w: 240, h: 40 },
      { x: 1840, y: 520, w: 960, h: 200 },
      { x: 2200, y: 160, w: 40, h: 240 },
      { x: 2430, y: 160, w: 40, h: 240 },
      { x: 0, y: 0, w: 40, h: 600 },
      { x: 2760, y: 0, w: 40, h: 520 },
    ],
    oneWayPlatforms: [
      { x: 160, y: 455, w: 120 },
      { x: 1960, y: 410, w: 120 },
    ],
    disappearingPlatforms: [
      { x: 1460, y: 480, w: 110, solidSec: 2.2, warnSec: 0.75, offSec: 1.4, phase: 0 },
      { x: 1640, y: 445, w: 110, solidSec: 2.2, warnSec: 0.75, offSec: 1.4, phase: 1.1 },
    ],
    rotatingPlatforms: [
      { cx: 790, cy: 480, radius: 95, arms: 3, armW: 92, rotSpeed: 0.75 },
    ],
    levers: [
      { id: "l5_shuttle", x: 360, y: 480 },
      { id: "l5_vault", x: 1240, y: 260 },
    ],
    movingPlatforms: [
      { x: 540, y: 540, w: 120, toX: 920, toY: 540, speed: 120, mode: "always", linkId: "l5_shuttle" },
      { x: 1460, y: 520, w: 120, toX: 1680, toY: 520, speed: 110, mode: "sun" },
    ],
    sunPlatforms: [
      { x: 1120, y: 425, w: 120 },
    ],
    moonPlatforms: [
      { x: 1260, y: 350, w: 120, invisible: false },
    ],
    doors: [
      { id: "d5_vault", x: 2200, y: 400, h: 120, type: "mech", linkId: "l5_vault" },
      { id: "d5_gear", x: 2430, y: 400, h: 120, type: "mech", linkId: "gp5_drive" },
    ],
    gearPuzzles: [
      {
        id: "gp5_drive",
        name: "Counter-Mesh Drive",
        linkId: "gp5_drive",
        gears: [
          { id: "g5_driver", x: 2282, y: 468, size: "large", interactive: true, control: "reverse", dir: -1, connectedTo: ["g5_idler"] },
          { id: "g5_idler", x: 2346, y: 424, size: "medium", interactive: false, connectedTo: ["g5_driver", "g5_output"] },
          { id: "g5_output", x: 2392, y: 468, size: "small", interactive: false, isOutput: true, targetDir: 1, connectedTo: ["g5_idler"] },
        ],
      },
    ],
    spikes: [
      { x: 1960, y: 498, count: 3 },
    ],
    movingSpikes: [
      { x: 1100, y: 498, count: 1, toX: 1340, toY: 498, speed: 95 },
    ],
    saws: [
      { x: 700, y: 450, toX: 860, toY: 450, speed: 130, rotSpeed: 10 },
      { x: 1620, y: 400, orbitRadius: 72, orbitSpeed: 2.0, rotSpeed: -11, size: "small" },
    ],
    checkpoints: [
      { x: 1140, y: 492 },
      { x: 1880, y: 492 },
    ],
    crystals: [
      { x: 780, y: 370, type: "blue" },
      { x: 1180, y: 220, type: "gold" },
      { x: 2020, y: 380, type: "hidden" },
    ],
    portal: { x: 2610, y: 472 },
    gearsBg: [
      { x: 640, y: 540, size: "large", dir: 1 },
      { x: 720, y: 540, size: "large", dir: -1 },
      { x: 1240, y: 420, size: "large", dir: 1 },
      { x: 1580, y: 520, size: "large", dir: -1 },
      { x: 2220, y: 310, size: "small", dir: 1 },
    ],
  },

  // =========================================================================
  // LEVEL 6: HALL OF TRAPS
  // =========================================================================
  {
    id: 6,
    name: "Hall of Traps",
    subtitle: "Outsmart spinning blades and crumbling stone",
    theme: "twilight",
    width: 2960,
    height: 720,
    startMode: "sun",
    spawn: { x: 100, y: 540 },
    initialToast: "Watch for crumbling sandstone blocks, patrolling saw-gears, and astrolabe alignment locks!",
    solids: [
      { x: 0, y: 600, w: 360, h: 120 },
      { x: 780, y: 560, w: 280, h: 160 },
      { x: 1460, y: 520, w: 280, h: 200 },
      { x: 2180, y: 540, w: 780, h: 180 },
      { x: 2240, y: 445, w: 120, h: 40 },
      { x: 2480, y: 180, w: 40, h: 240 },
      { x: 2670, y: 180, w: 40, h: 240 },
      { x: 0, y: 0, w: 40, h: 600 },
      { x: 2920, y: 0, w: 40, h: 540 },
    ],
    fallingBlocks: [
      { x: 440, y: 570 },
      { x: 560, y: 550 },
      { x: 680, y: 550 },
      { x: 1840, y: 520 },
      { x: 1960, y: 500 },
      { x: 2080, y: 520 },
    ],
    sunPlatforms: [
      { x: 1120, y: 520, w: 120 },
      { x: 1280, y: 500, w: 120 },
    ],
    moonPlatforms: [
      { x: 1200, y: 380, w: 120, invisible: false },
    ],
    saws: [
      { x: 840, y: 520, toX: 1000, toY: 520, speed: 140, rotSpeed: 9 },
      { x: 1220, y: 450, toX: 1220, toY: 560, speed: 120, rotSpeed: -7.5 },
      { x: 1520, y: 480, toX: 1680, toY: 480, speed: 155, rotSpeed: 12, size: "large" },
      { x: 1960, y: 420, toX: 1960, toY: 560, speed: 135, rotSpeed: -9.5 },
    ],
    spikes: [
      { x: 2300, y: 518, count: 3 },
    ],
    timedSpikes: [
      { x: 1520, y: 498, count: 2, retractSec: 1.4, warnSec: 0.7, activeSec: 1.4 },
    ],
    enemies: [
      { id: "e6_patrol", type: "patrol", x: 220, y: 582, minX: 165, maxX: 330, speed: 68 },
      { id: "e6_flyer", type: "flyer", x: 1120, y: 430, minX: 1090, maxX: 1360, speed: 82 },
    ],
    levers: [
      { id: "l6_exit", x: 2300, y: 425 },
    ],
    doors: [
      { id: "d6_exit", x: 2480, y: 420, h: 120, type: "mech", linkId: "l6_exit" },
      { id: "d6_gear", x: 2670, y: 420, h: 120, type: "mech", linkId: "gp6_align" },
    ],
    gearPuzzles: [
      {
        id: "gp6_align",
        name: "Astrolabe Alignment",
        linkId: "gp6_align",
        gears: [
          { id: "g6_crank", x: 2562, y: 476, size: "large", interactive: true, control: "step", angleStep: 2, targetStep: 0, showAlignRing: true, connectedTo: ["g6_wheel"] },
          { id: "g6_wheel", x: 2630, y: 476, size: "medium", interactive: false, isOutput: true, angleStep: 2, targetStep: 0, showAlignRing: true, connectedTo: ["g6_crank"] },
        ],
      },
    ],
    checkpoints: [
      { x: 820, y: 532 },
      { x: 1500, y: 492 },
    ],
    crystals: [
      { x: 560, y: 450, type: "blue" },
      { x: 1260, y: 320, type: "hidden" },
      { x: 1960, y: 360, type: "gold" },
    ],
    portal: { x: 2800, y: 492 },
    gearsBg: [
      { x: 920, y: 340, size: "large", dir: 1 },
      { x: 1600, y: 300, size: "large", dir: -1 },
    ],
  },

  // =========================================================================
  // LEVEL 7: TWIN FORCES
  // =========================================================================
  {
    id: 7,
    name: "Twin Forces",
    subtitle: "Dance between sunlight and starlight",
    theme: "twilight",
    width: 2880,
    height: 720,
    startMode: "sun",
    spawn: { x: 100, y: 540 },
    initialToast: "Switch between Sun & Moon mid-jump, or unleash Eclipse Mode (X) to hold both at once!",
    solids: [
      { x: 0, y: 600, w: 340, h: 120 },
      { x: 920, y: 560, w: 280, h: 160 },
      { x: 1280, y: 560, w: 680, h: 160 },
      { x: 1360, y: 180, w: 540, h: 40 },
      { x: 1720, y: 220, w: 40, h: 220 },
      { x: 1860, y: 220, w: 40, h: 220 },
      { x: 2440, y: 520, w: 440, h: 200 },
      { x: 2570, y: 160, w: 40, h: 240 },
      { x: 2685, y: 160, w: 40, h: 240 },
      { x: 0, y: 0, w: 40, h: 600 },
      { x: 2840, y: 0, w: 40, h: 520 },
    ],
    sunPlatforms: [
      { x: 380, y: 540, w: 120 },
      { x: 720, y: 500, w: 120 },
      { x: 2020, y: 520, w: 120 },
      { x: 2280, y: 490, w: 120 },
    ],
    moonPlatforms: [
      { x: 550, y: 510, w: 120, invisible: false },
      { x: 2150, y: 470, w: 120, invisible: false },
    ],
    gravityBlocks: [
      { x: 1480, y: 520 },
    ],
    plates: [
      { id: "p7_ceil", x: 1480, y: 228, ceiling: true },
    ],
    gravitySwitches: [
      { id: "gs7_left", x: 1400, y: 516, dir: "left" },
      { id: "gs7_down", x: 1640, y: 516, dir: "down" },
    ],
    levers: [
      { id: "l7_timed", x: 2625, y: 500 },
    ],
    doors: [
      { id: "d7_mech", x: 1720, y: 440, h: 120, type: "mech", linkId: "p7_ceil" },
      { id: "d7_sun", x: 1860, y: 440, h: 120, type: "sun" },
      { id: "d7_laser", x: 2570, y: 400, h: 120, type: "laser", linkId: "lr7_exit" },
      { id: "d7_timed", x: 2685, y: 400, h: 120, type: "timed", timedSec: 5.5, linkId: "l7_timed" },
    ],
    laserSwitches: [
      { id: "ls7_rot_ctrl", x: 1340, y: 528, active: false, label: "LASER" },
    ],
    lasers: [
      { id: "lz7_rot", mode: "rotating", x: 1580, y: 245, minAngle: 35, maxAngle: 145, rotSpeed: 42, linkId: "ls7_rot_ctrl", invertLink: true },
      { id: "lz7_puzzle", mode: "horizontal", dir: "right", x: 2455, y: 486, color: 0x55ebff, harmless: true },
    ],
    mirrors: [
      { id: "m7_1", x: 2505, y: 486, angles: [0, 135, 45, 90], angle: 0 },
    ],
    laserReceivers: [
      { id: "lr7_exit", x: 2505, y: 382 },
    ],
    saws: [
      { x: 2150, y: 370, toX: 2150, toY: 560, speed: 120 },
    ],
    checkpoints: [
      { x: 960, y: 532 },
      { x: 1920, y: 532 },
    ],
    crystals: [
      { x: 610, y: 420, type: "blue" },
      { x: 1580, y: 300, type: "hidden" },
      { x: 2210, y: 340, type: "gold" },
    ],
    portal: { x: 2770, y: 472 },
    gearsBg: [
      { x: 600, y: 320, size: "large", dir: 1 },
      { x: 1540, y: 380, size: "large", dir: -1 },
    ],
  },

  // =========================================================================
  // LEVEL 8: THE BROKEN OBSERVATORY
  // =========================================================================
  {
    id: 8,
    name: "The Broken Observatory",
    subtitle: "Realign the shattered astrolabe decks",
    theme: "moon",
    width: 3160,
    height: 760,
    startMode: "sun",
    spawn: { x: 100, y: 580 },
    initialToast: "Combine lifts, pushable crates, gravity cubes, and compound gear locks across the Observatory!",
    solids: [
      { x: 0, y: 640, w: 680, h: 120 },
      { x: 560, y: 360, w: 560, h: 40 },
      { x: 1080, y: 120, w: 40, h: 120 },
      { x: 1120, y: 640, w: 1040, h: 120 },
      { x: 1640, y: 460, w: 40, h: 180 },
      { x: 1400, y: 250, w: 560, h: 40 },
      { x: 2200, y: 540, w: 960, h: 220 },
      { x: 2560, y: 200, w: 40, h: 220 },
      { x: 2820, y: 200, w: 40, h: 220 },
      { x: 0, y: 0, w: 40, h: 640 },
      { x: 3120, y: 0, w: 40, h: 540 },
    ],
    pushBlocks: [
      { x: 340, y: 600 },
    ],
    movingPlatforms: [
      { x: 460, y: 640, w: 120, toX: 460, toY: 360, speed: 100, mode: "sun" },
    ],
    plates: [
      { id: "p8_upper", x: 960, y: 352, ceiling: false },
      { id: "p8_lower", x: 1860, y: 632, ceiling: false },
    ],
    gravitySwitches: [
      { id: "gs8_right", x: 1600, y: 596, dir: "right" },
      { id: "gs8_down", x: 1710, y: 596, dir: "down" },
    ],
    gravityBlocks: [
      { x: 1460, y: 600 },
    ],
    moonPlatforms: [
      { x: 1320, y: 450, w: 120, invisible: false },
      { x: 1520, y: 350, w: 280, invisible: false },
      { x: 2280, y: 420, w: 120, invisible: true },
      { x: 2420, y: 320, w: 120, invisible: true },
    ],
    sunPlatforms: [
      { x: 1260, y: 545, w: 120 },
      { x: 1960, y: 580, w: 120 },
    ],
    doors: [
      { id: "d8_upper", x: 1080, y: 240, h: 120, type: "mech", linkId: "p8_upper" },
      { id: "d8_exit", x: 2560, y: 420, h: 120, type: "mech", linkId: "p8_lower" },
      { id: "d8_gear", x: 2820, y: 420, h: 120, type: "mech", linkId: "gp8_observatory" },
    ],
    gearPuzzles: [
      {
        id: "gp8_observatory",
        name: "Observatory Gear Train",
        linkId: "gp8_observatory",
        gears: [
          { id: "g8_crank", x: 2635, y: 488, size: "small", interactive: true, control: "step", angleStep: 1, targetStep: 0, showAlignRing: true, connectedTo: ["g8_hub"] },
          { id: "g8_hub", x: 2698, y: 456, size: "large", interactive: false, angleStep: 3, targetStep: 0, showAlignRing: true, connectedTo: ["g8_crank", "g8_drive", "g8_output"] },
          { id: "g8_drive", x: 2762, y: 492, size: "medium", interactive: true, control: "reverse", dir: -1, connectedTo: ["g8_hub"] },
          { id: "g8_output", x: 2768, y: 424, size: "small", interactive: false, isOutput: true, targetDir: 1, angleStep: 1, targetStep: 0, showAlignRing: true, connectedTo: ["g8_hub"] },
        ],
      },
    ],
    spikes: [
      { x: 1240, y: 618, count: 3 },
    ],
    saws: [
      { x: 1740, y: 380, toX: 1960, toY: 380, speed: 130, rotSpeed: 8.5, size: "large" },
      { x: 2350, y: 420, orbitRadius: 68, orbitSpeed: -2.1, rotSpeed: 11 },
    ],
    enemies: [
      { id: "e8_patrol", type: "patrol", x: 1420, y: 622, minX: 1360, maxX: 1560, speed: 78 },
      { id: "e8_flyer", type: "flyer", x: 1780, y: 340, minX: 1720, maxX: 2040, speed: 92 },
      { id: "e8_turret", type: "turret", x: 2490, y: 522, facing: "left", detectRange: 300 },
    ],
    checkpoints: [
      { x: 1160, y: 612 },
      { x: 2240, y: 512 },
    ],
    crystals: [
      { x: 760, y: 290, type: "blue" },
      { x: 1520, y: 310, type: "blue" },
      { x: 2480, y: 260, type: "gold" },
    ],
    portal: { x: 2980, y: 492 },
    gearsBg: [
      { x: 460, y: 490, size: "large", dir: 1 },
      { x: 1640, y: 340, size: "large", dir: -1 },
      { x: 2580, y: 310, size: "large", dir: 1 },
    ],
  },

  // =========================================================================
  // LEVEL 9: ECLIPSE CHALLENGE
  // =========================================================================
  {
    id: 9,
    name: "Eclipse Challenge",
    subtitle: "Unite Sun and Moon in cosmic balance",
    theme: "eclipse",
    width: 3220,
    height: 760,
    startMode: "sun",
    spawn: { x: 100, y: 580 },
    initialToast: "Activate ECLIPSE MODE (X) near Eclipse Altars and press USE (E) to unseal Eclipse Gates!",
    solids: [
      { x: 0, y: 640, w: 400, h: 120 },
      { x: 1040, y: 580, w: 360, h: 180 },
      { x: 1280, y: 220, w: 40, h: 240 },
      { x: 1400, y: 580, w: 320, h: 180 },
      { x: 2360, y: 560, w: 860, h: 200 },
      { x: 2680, y: 200, w: 40, h: 240 },
      { x: 2880, y: 200, w: 40, h: 240 },
      { x: 0, y: 0, w: 40, h: 640 },
      { x: 3180, y: 0, w: 40, h: 560 },
    ],
    sunPlatforms: [
      { x: 450, y: 570, w: 120 },
      { x: 780, y: 530, w: 120 },
      { x: 1780, y: 540, w: 120 },
      { x: 2100, y: 500, w: 120 },
    ],
    moonPlatforms: [
      { x: 615, y: 520, w: 120, invisible: false },
      { x: 920, y: 550, w: 110, invisible: true },
      { x: 1940, y: 490, w: 120, invisible: false },
      { x: 2240, y: 530, w: 110, invisible: false },
    ],
    altars: [
      { id: "altar9_1", x: 1160, y: 552 },
      { id: "altar9_2", x: 2520, y: 532 },
    ],
    levers: [
      { id: "l9_sanctum", x: 2820, y: 540 },
    ],
    energySwitches: [
      { id: "es9_eclipse", x: 2750, y: 534, requireMode: "eclipse" },
    ],
    multiMechanisms: [
      { id: "mm9_sanctum", x: 2810, y: 420, links: ["es9_eclipse", "l9_sanctum"], mode: "all" },
    ],
    gravitySwitches: [
      { id: "gs9_cycle", x: 2450, y: 516, dir: "cycle" },
    ],
    doors: [
      { id: "d9_ec1", x: 1280, y: 460, h: 120, type: "eclipse", linkId: "altar9_1" },
      { id: "d9_ec2", x: 2680, y: 440, h: 120, type: "eclipse", linkId: "altar9_2" },
      { id: "d9_locked", x: 2880, y: 440, h: 120, type: "locked", linkId: "mm9_sanctum" },
    ],
    fallingBlocks: [
      { x: 1480, y: 470 },
      { x: 1600, y: 430 },
    ],
    saws: [
      { x: 650, y: 430, toX: 820, toY: 430, speed: 145 },
      { x: 1980, y: 400, toX: 2160, toY: 400, speed: 155 },
    ],
    spikes: [
      { x: 1460, y: 558, count: 3 },
    ],
    checkpoints: [
      { x: 1080, y: 552 },
      { x: 2400, y: 532 },
    ],
    crystals: [
      { x: 675, y: 380, type: "blue" },
      { x: 1600, y: 360, type: "hidden" },
      { x: 2160, y: 360, type: "gold" },
    ],
    portal: { x: 3040, y: 512 },
    gearsBg: [
      { x: 700, y: 300, size: "large", dir: 1 },
      { x: 1300, y: 340, size: "large", dir: -1 },
      { x: 2690, y: 320, size: "large", dir: 1 },
    ],
  },

  // =========================================================================
  // LEVEL 10: ARCHIMEDES' FINAL TRIAL
  // =========================================================================
  {
    id: 10,
    name: "Archimedes' Final Trial",
    subtitle: "Master every force and escape the temple",
    theme: "eclipse",
    width: 3640,
    height: 760,
    startMode: "sun",
    spawn: { x: 100, y: 580 },
    initialToast: "The Final Trial! Combine all Sun, Moon, Gravity, Gear & Eclipse mastery!",
    solids: [
      { x: 0, y: 640, w: 360, h: 120 },
      { x: 960, y: 560, w: 320, h: 200 },
      { x: 1520, y: 580, w: 720, h: 180 },
      { x: 1620, y: 200, w: 560, h: 40 },
      { x: 2000, y: 240, w: 40, h: 220 },
      { x: 2140, y: 240, w: 40, h: 220 },
      { x: 2740, y: 540, w: 900, h: 220 },
      { x: 3080, y: 180, w: 40, h: 240 },
      { x: 3340, y: 180, w: 40, h: 240 },
      { x: 0, y: 0, w: 40, h: 640 },
      { x: 3600, y: 0, w: 40, h: 540 },
    ],
    fallingBlocks: [
      { x: 430, y: 600 },
      { x: 560, y: 570 },
      { x: 2340, y: 550 },
      { x: 2480, y: 530 },
    ],
    sunPlatforms: [
      { x: 670, y: 540, w: 120 },
      { x: 2580, y: 510, w: 120 },
    ],
    moonPlatforms: [
      { x: 810, y: 520, w: 120, invisible: false },
      { x: 1040, y: 420, w: 120, invisible: true },
    ],
    movingPlatforms: [
      { x: 1320, y: 560, w: 120, toX: 1440, toY: 560, speed: 110, mode: "always", linkId: "l10_gate" },
    ],
    pushBlocks: [
      { x: 1640, y: 540 },
    ],
    gravityBlocks: [
      { x: 1760, y: 540 },
    ],
    plates: [
      { id: "p10_floor", x: 1900, y: 572, ceiling: false },
      { id: "p10_ceil", x: 1760, y: 248, ceiling: true },
    ],
    levers: [
      { id: "l10_gate", x: 1160, y: 540 },
    ],
    altars: [
      { id: "altar10_final", x: 2920, y: 512 },
    ],
    gravitySwitches: [
      { id: "gs10_up", x: 1690, y: 536, dir: "up" },
      { id: "gs10_left", x: 1960, y: 496, dir: "left" },
      { id: "gs10_down", x: 2800, y: 496, dir: "down" },
    ],
    doors: [
      { id: "d10_1", x: 2000, y: 460, h: 120, type: "mech", linkId: "p10_ceil" },
      { id: "d10_2", x: 2140, y: 460, h: 120, type: "mech", linkId: "p10_floor" },
      { id: "d10_final", x: 3080, y: 420, h: 120, type: "eclipse", linkId: "altar10_final" },
      { id: "d10_gear", x: 3340, y: 420, h: 120, type: "mech", linkId: "gp10_trial" },
    ],
    gearPuzzles: [
      {
        id: "gp10_trial",
        name: "Grand Eclipse Cogwork",
        linkId: "gp10_trial",
        gears: [
          { id: "g10_crank", x: 3165, y: 482, size: "medium", interactive: true, control: "step", angleStep: 1, targetStep: 0, showAlignRing: true, connectedTo: ["g10_drive"] },
          { id: "g10_drive", x: 3224, y: 446, size: "small", interactive: true, control: "reverse", dir: -1, connectedTo: ["g10_crank", "g10_output"] },
          { id: "g10_output", x: 3278, y: 482, size: "large", interactive: false, isOutput: true, targetDir: -1, angleStep: 1, targetStep: 0, showAlignRing: true, connectedTo: ["g10_drive"] },
        ],
      },
    ],
    saws: [
      { x: 560, y: 460, toX: 760, toY: 460, speed: 150 },
      { x: 1840, y: 400, toX: 1840, toY: 530, speed: 125 },
      { x: 2420, y: 430, toX: 2620, toY: 430, speed: 160 },
    ],
    spikes: [
      { x: 1020, y: 538, count: 2 },
      { x: 2780, y: 518, count: 2 },
    ],
    checkpoints: [
      { x: 990, y: 532 },
      { x: 1560, y: 552 },
      { x: 2860, y: 512 },
    ],
    crystals: [
      { x: 1100, y: 350, type: "hidden" },
      { x: 1880, y: 300, type: "blue" },
      { x: 2560, y: 360, type: "gold" },
    ],
    portal: { x: 3480, y: 492 },
    gearsBg: [
      { x: 740, y: 340, size: "large", dir: 1 },
      { x: 1380, y: 420, size: "large", dir: -1 },
      { x: 2020, y: 340, size: "large", dir: 1 },
      { x: 3100, y: 300, size: "large", dir: -1 },
      { x: 3170, y: 340, size: "small", dir: 1 },
    ],
  },
];
