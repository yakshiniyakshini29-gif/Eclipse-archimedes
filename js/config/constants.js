/**
 * Centralized game constants, physics tuning, texture/animation keys, and theme palettes.
 */

export const STORAGE_KEY = "eclipse_archimedes_save_v1";

export const TOTAL_LEVELS = 10;
export const CRYSTALS_PER_LEVEL = 3;

export const PHYSICS_CONFIG = Object.freeze({
  GRAVITY_Y: 1050,
  GRAVITY_MAGNITUDE: 1050,
  TILE_BIAS: 32,
  WORLD_BOTTOM_PADDING: 140,
  ABYSS_OFFSET: 50,
  GRAVITY_BLOCK_LIFT_Y: -1550, // net -500 upward when world gravity is +1050
  PUSH_ASSIST_SPEED: 125,
  PLATE_TRIGGER_DX: 34,
  PLATE_TRIGGER_DY: 36,
});

export const GRAVITY_ORDER = Object.freeze(["down", "up", "left", "right"]);

export const GRAVITY_DEFS = Object.freeze({
  down: Object.freeze({
    dir: "down",
    gx: 0,
    gy: 1,
    tx: 1,
    ty: 0,
    angle: 0,
    bodyW: 24,
    bodyH: 46,
    offsetX: 10,
    offsetY: 8,
    maxVx: 280,
    maxVy: 820,
    auraColor: 0xf5c351,
    streamColor: 0xf5c351,
    label: "DOWN",
  }),
  up: Object.freeze({
    dir: "up",
    gx: 0,
    gy: -1,
    tx: 1,
    ty: 0,
    angle: 180,
    bodyW: 24,
    bodyH: 46,
    offsetX: 10,
    offsetY: 2,
    maxVx: 280,
    maxVy: 820,
    auraColor: 0x7ae9ff,
    streamColor: 0x7ae9ff,
    label: "UP",
  }),
  left: Object.freeze({
    dir: "left",
    gx: -1,
    gy: 0,
    tx: 0,
    ty: 1,
    angle: 90,
    bodyW: 46,
    bodyH: 24,
    offsetX: -4,
    offsetY: 16,
    maxVx: 820,
    maxVy: 280,
    auraColor: 0xc887ff,
    streamColor: 0xc887ff,
    label: "LEFT",
  }),
  right: Object.freeze({
    dir: "right",
    gx: 1,
    gy: 0,
    tx: 0,
    ty: -1,
    angle: -90,
    bodyW: 46,
    bodyH: 24,
    offsetX: 2,
    offsetY: 16,
    maxVx: 820,
    maxVy: 280,
    auraColor: 0x6dffb8,
    streamColor: 0x6dffb8,
    label: "RIGHT",
  }),
});

export const PLAYER_CONFIG = Object.freeze({
  MOVE_SPEED: 245,
  GROUND_ACCEL: 1750,
  GROUND_DECEL: 2100,
  GROUND_TURN_ACCEL: 3400,
  AIR_ACCEL: 1400,
  AIR_DECEL: 850,
  AIR_TURN_ACCEL: 2100,
  WALK_TO_RUN_SPEED: 165,
  JUMP_VELOCITY: -525,
  JUMP_CUT_MULTIPLIER: 0.52,
  JUMP_RELEASE_GRAVITY_MULT: 1.4,
  MAX_VX: 280,
  MAX_VY: 820,
  BODY_WIDTH: 24,
  BODY_HEIGHT: 46,
  BODY_OFFSET_X: 10,
  BODY_OFFSET_Y: 8,
  MAX_HEARTS: 3,
  COYOTE_TIME_SEC: 0.12,
  JUMP_BUFFER_SEC: 0.14,
  LANDING_ANIM_SEC: 0.14,
  LANDING_MIN_FALL_VY: 70,
  MIN_AIRBORNE_LAND_SEC: 0.06,
  FALL_VY_THRESHOLD: 45,
  CORNER_CORRECTION_PX: 8,
  GRAVITY_TRANSITION_MS: 220,
  GRAVITY_SWITCH_RANGE: 64,
  ENERGY_SWITCH_RANGE: 70,
  INTERACT_ANIM_SEC: 0.28,
  DEATH_ANIM_SEC: 0.58,
  INVULN_DURATION_SEC: 1.25,
  HURT_KNOCKUP_VY: -340,
  LEVER_INTERACT_RANGE: 68,
  ALTAR_INTERACT_RANGE: 76,
});

export const ECLIPSE_CONFIG = Object.freeze({
  MAX_ENERGY: 100,
  MIN_ACTIVATION_ENERGY: 25,
  DRAIN_PER_SEC: 18,
  REGEN_PER_SEC: 14,
  COOLDOWN_SEC: 2.4,
  CRYSTAL_ENERGY_BONUS: 40,
});

export const TIME_CONFIG = Object.freeze({
  SLOW_SCALE: 0.35,
  MAX_ENERGY: 100,
  MIN_ACTIVATION_ENERGY: 25,
  DRAIN_PER_SEC: 22,
  REGEN_PER_SEC: 16,
  COOLDOWN_SEC: 4.5,
  CRYSTAL_ENERGY_BONUS: 30,
});

export const GEAR_SIZES = Object.freeze({
  small: Object.freeze({ texture: "gear_small", radius: 24, teeth: 8, baseSpeed: 1.9 }),
  medium: Object.freeze({ texture: "gear_medium", radius: 33, teeth: 10, baseSpeed: 1.52 }),
  large: Object.freeze({ texture: "gear_large", radius: 42, teeth: 12, baseSpeed: 1.26 }),
});

export const GEAR_INTERACT_RANGE = 76;

export const CRYSTAL_TYPES = Object.freeze({
  blue: Object.freeze({
    key: "blue",
    label: "BLUE CRYSTAL",
    texture: "crystal",
    color: 0x7ae9ff,
    eclipseBonus: 40,
    timeBonus: 30,
  }),
  gold: Object.freeze({
    key: "gold",
    label: "RARE GOLD CRYSTAL",
    texture: "crystal_gold",
    color: 0xffe066,
    eclipseBonus: 70,
    timeBonus: 55,
  }),
  hidden: Object.freeze({
    key: "hidden",
    label: "HIDDEN CRYSTAL",
    texture: "crystal_hidden",
    color: 0xd89eff,
    eclipseBonus: 55,
    timeBonus: 45,
  }),
});

export const DEFAULT_AUDIO_SETTINGS = Object.freeze({
  MUSIC_VOLUME: 0.7,
  SFX_VOLUME: 0.85,
  MUTED: false,
});

export const SCENE_KEYS = Object.freeze({
  BOOT: "BootScene",
  MENU_BG: "MenuBgScene",
  GAME: "GameScene",
});

export const TEXTURE_KEYS = Object.freeze({
  PLAYER: "player",
  STONE_BLOCK: "stone_block",
  PILLAR_BG: "pillar_bg",
  SUN_PLATFORM: "sun_platform",
  MOON_PLATFORM: "moon_platform",
  DISAPPEAR_PLATFORM: "disappear_platform",
  ROTATING_PLATFORM: "rotating_platform",
  ONEWAY_PLATFORM: "oneway_platform",
  MECH_DOOR: "mech_door",
  SUN_DOOR: "sun_door",
  ECLIPSE_DOOR: "eclipse_door",
  PUSH_BLOCK: "push_block",
  GRAVITY_BLOCK: "gravity_block",
  FALLING_BLOCK: "falling_block",
  LEVER_OFF: "lever_off",
  LEVER_ON: "lever_on",
  PLATE_UP: "plate_up",
  PLATE_DOWN: "plate_down",
  ENERGY_SWITCH_OFF: "energy_switch_off",
  ENERGY_SWITCH_ON: "energy_switch_on",
  LOCKED_DOOR: "locked_door",
  TIMED_DOOR: "timed_door",
  ECLIPSE_ALTAR: "eclipse_altar",
  GEAR_LARGE: "gear_large",
  GEAR_MEDIUM: "gear_medium",
  GEAR_SMALL: "gear_small",
  SAW_TRAP: "saw_trap",
  BLADE_LARGE: "blade_large",
  SPIKES: "spikes",
  LASER_EMITTER: "laser_emitter",
  LASER_MIRROR: "laser_mirror",
  LASER_RECEIVER: "laser_receiver",
  LASER_SWITCH_OFF: "laser_switch_off",
  LASER_SWITCH_ON: "laser_switch_on",
  LASER_DOOR: "laser_door",
  ENEMY_PATROL: "enemy_patrol",
  ENEMY_FLYER: "enemy_flyer",
  ENEMY_TURRET: "enemy_turret",
  CRYSTAL: "crystal",
  CRYSTAL_GOLD: "crystal_gold",
  CRYSTAL_HIDDEN: "crystal_hidden",
  CHECKPOINT_OFF: "checkpoint_off",
  CHECKPOINT_ON: "checkpoint_on",
  PORTAL: "portal",
  PARTICLE_GLOW: "particle_glow",
  GRAVITY_SWITCH: "gravity_switch",
});

export const ANIM_KEYS = Object.freeze({
  IDLE: "arch_idle",
  WALK: "arch_walk",
  RUN: "arch_run",
  JUMP: "arch_jump",
  FALL: "arch_fall",
  LAND: "arch_land",
  DEATH: "arch_death",
  INTERACT: "arch_interact",
  ENEMY_PATROL_MOVE: "enemy_patrol_move",
  ENEMY_FLYER_IDLE: "enemy_flyer_idle",
  ENEMY_TURRET_IDLE: "enemy_turret_idle",
});

export const THEME_PALETTES = Object.freeze({
  sun: Object.freeze({
    skyTop: 0x11152c,
    skyBottom: 0x21294a,
    orbColor: 0xf5c351,
  }),
  moon: Object.freeze({
    skyTop: 0x080e24,
    skyBottom: 0x17294d,
    orbColor: 0x9fd7ff,
  }),
  eclipse: Object.freeze({
    skyTop: 0x160b26,
    skyBottom: 0x261742,
    orbColor: 0xc887ff,
  }),
  twilight: Object.freeze({
    skyTop: 0x11152c,
    skyBottom: 0x21294a,
    orbColor: 0xf5c351,
  }),
});
