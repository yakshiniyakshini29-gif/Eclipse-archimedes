/**
 * Core Playable Phaser 3 Gameplay Scene for Eclipse Archimedes.
 * Handles physics, Sun/Moon/Eclipse powers, movable & gravity blocks, levers, plates,
 * gears, falling blocks, moving traps, checkpoints, 3 crystals, and exit portal.
 */
(function (global) {
  const GRAVITY_Y = 1050;
  const MOVE_SPEED = 245;
  const JUMP_VEL = -525;
  const ECLIPSE_DRAIN_PER_SEC = 18;
  const ECLIPSE_REGEN_PER_SEC = 14;
  const ECLIPSE_COOLDOWN_SEC = 2.4;

  class GameScene extends Phaser.Scene {
    constructor() {
      super({ key: "GameScene" });
    }

    init(data) {
      this.levelId = (data && data.levelId) || 1;
      this.levelData = global.GAME_LEVELS.find((l) => l.id === this.levelId) || global.GAME_LEVELS[0];
    }

    create() {
      global.TextureFactory.generateAll(this);

      // Level runtime state
      this.baseMode = this.levelData.startMode || "sun"; // "sun" | "moon"
      this.eclipseActive = false;
      this.eclipseEnergy = 100;
      this.eclipseCooldown = 0;
      this.hearts = 3;
      this.collectedCrystals = 0;
      this.elapsedSec = 0;
      this.isLevelOver = false;
      this.isPaused = false;
      this.invulnTimer = 0;
      this.coyoteTimer = 0;
      this.jumpBufferTimer = 0;
      this.interactTimer = 0;
      this.respawnPoint = { x: this.levelData.spawn.x, y: this.levelData.spawn.y };
      this.signalStates = {}; // levers & plates & altars
      this.shownTutorials = new Set();

      // World bounds & physics
      const worldW = this.levelData.width;
      const worldH = this.levelData.height;
      this.physics.world.setBounds(0, 0, worldW, worldH + 140);
      this.physics.world.gravity.y = GRAVITY_Y;

      this._createAnimations();

      // Physics groups & entity arrays (initialize before _createBackground uses gears)
      this.solidsGroup = this.physics.add.staticGroup();
      this.sunPlatforms = [];
      this.moonPlatforms = [];
      this.movingPlatforms = [];
      this.fallingBlocks = [];
      this.pushBlocks = this.physics.add.group();
      this.gravityBlocks = this.physics.add.group();
      this.doors = [];
      this.levers = [];
      this.plates = [];
      this.altars = [];
      this.spikesGroup = this.physics.add.staticGroup();
      this.saws = [];
      this.checkpoints = [];
      this.crystals = [];
      this.gears = [];

      this._createBackground(worldW, worldH);

      this._buildLevelGeometry();
      this._createPlayer();
      this._setupCollisions();
      this._setupKeyboard();

      // Camera setup with responsive zoom
      this.cameras.main.setBounds(0, 0, worldW, worldH);
      this.cameras.main.startFollow(this.player, true, 0.12, 0.12);
      this._updateCameraZoom();
      this.scale.on("resize", this._updateCameraZoom, this);

      // Prompt indicator above player when near interactive object
      this.interactHint = this.add
        .text(0, 0, "USE", {
          fontSize: "12px",
          fontStyle: "bold",
          color: "#ffe58f",
          backgroundColor: "#14182e",
          padding: { x: 6, y: 2 },
        })
        .setOrigin(0.5)
        .setDepth(30)
        .setVisible(false);

      // Apply initial mode visuals & audio mood
      this._applyModeVisuals(false);
      global.AudioEngine.setMood(this.baseMode);
      global.AudioEngine.startMusic();

      if (this.levelData.initialToast) {
        this._emitToast(this.levelData.initialToast, 4600);
      }
      this._syncHUD();

      this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
        this.scale.off("resize", this._updateCameraZoom, this);
      });
    }

    _createAnimations() {
      if (this.anims.exists("arch_idle")) return;
      this.anims.create({
        key: "arch_idle",
        frames: this.anims.generateFrameNumbers("player", { start: 0, end: 1 }),
        frameRate: 3,
        repeat: -1,
      });
      this.anims.create({
        key: "arch_run",
        frames: this.anims.generateFrameNumbers("player", { start: 2, end: 5 }),
        frameRate: 10,
        repeat: -1,
      });
      this.anims.create({
        key: "arch_jump",
        frames: [{ key: "player", frame: 6 }],
        frameRate: 1,
      });
      this.anims.create({
        key: "arch_interact",
        frames: [{ key: "player", frame: 7 }],
        frameRate: 1,
      });
    }

    _createBackground(w, h) {
      const theme = this.levelData.theme || "sun";
      const topCol = theme === "moon" ? 0x080e24 : theme === "eclipse" ? 0x160b26 : 0x11152c;
      const botCol = theme === "moon" ? 0x17294d : theme === "eclipse" ? 0x261742 : 0x21294a;

      const sky = this.add.graphics().setDepth(-20);
      sky.fillGradientStyle(topCol, topCol, botCol, botCol, 1);
      sky.fillRect(0, 0, w, h);

      // Distant glowing celestial disc (parallax feel)
      const orbColor = theme === "moon" ? 0x9fd7ff : theme === "eclipse" ? 0xc887ff : 0xf5c351;
      this.celestialDisc = this.add.circle(w * 0.25, 160, 82, orbColor, 0.14).setScrollFactor(0.18).setDepth(-18);
      this.celestialRing = this.add
        .circle(w * 0.25, 160, 108)
        .setStrokeStyle(2, orbColor, 0.22)
        .setScrollFactor(0.18)
        .setDepth(-18);

      // Background Greek Doric pillars
      for (let px = 180; px < w; px += 340) {
        this.add.image(px, h - 220, "pillar_bg").setAlpha(0.28).setScale(1.3).setDepth(-12).setScrollFactor(0.7);
      }

      // Decorative rotating mechanical temple gears
      (this.levelData.gearsBg || []).forEach((g) => {
        const key = g.size === "small" ? "gear_small" : "gear_large";
        const sp = this.add.image(g.x, g.y, key).setAlpha(0.32).setDepth(-8);
        sp._dir = g.dir || 1;
        this.gears.push(sp);
      });

      // Ambient mode tint overlay (screen-space)
      this.modeTintOverlay = this.add
        .rectangle(0, 0, 4000, 4000, 0xf5c351, 0)
        .setOrigin(0)
        .setScrollFactor(0)
        .setDepth(25);
    }

    _buildLevelGeometry() {
      const L = this.levelData;

      // 1. Solid Carved Temple Stone
      (L.solids || []).forEach((s) => {
        const ts = this.add.tileSprite(s.x + s.w / 2, s.y + s.h / 2, s.w, s.h, "stone_block");
        this.physics.add.existing(ts, true);
        ts.body.updateFromGameObject();
        this.solidsGroup.add(ts);
      });

      // 2. Solar Platforms
      (L.sunPlatforms || []).forEach((p) => {
        const sp = this.add.tileSprite(p.x + p.w / 2, p.y + 12, p.w, 24, "sun_platform").setDepth(4);
        this.physics.add.existing(sp, true);
        sp.body.updateFromGameObject();
        this.sunPlatforms.push(sp);
      });

      // 3. Moon Platforms & Invisible Pathways
      (L.moonPlatforms || []).forEach((p) => {
        const sp = this.add.tileSprite(p.x + p.w / 2, p.y + 12, p.w, 24, "moon_platform").setDepth(4);
        this.physics.add.existing(sp, true);
        sp.body.updateFromGameObject();
        sp._invisibleInSun = !!p.invisible;
        this.moonPlatforms.push(sp);
      });

      // 4. Moving Gear Platforms
      (L.movingPlatforms || []).forEach((m) => {
        const tex = m.mode === "moon" ? "moon_platform" : "sun_platform";
        const mp = this.add.tileSprite(m.x + m.w / 2, m.y + 12, m.w, 24, tex).setDepth(5);
        this.physics.add.existing(mp, false);
        mp.body.setImmovable(true);
        mp.body.setAllowGravity(false);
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
        this.movingPlatforms.push(mp);
      });

      // 5. Falling Cracked Blocks
      (L.fallingBlocks || []).forEach((f) => {
        const fb = this.physics.add.sprite(f.x + 24, f.y + 14, "falling_block").setDepth(5);
        fb.body.setImmovable(true);
        fb.body.setAllowGravity(false);
        fb._origin = { x: f.x + 24, y: f.y + 14 };
        fb._state = "idle"; // idle | shaking | falling | respawning
        this.fallingBlocks.push(fb);
      });

      // 6. Pushable Crates
      (L.pushBlocks || []).forEach((b) => {
        const pb = this.physics.add.sprite(b.x, b.y, "push_block").setDepth(7);
        pb.body.setSize(38, 38);
        pb.body.setMass(3);
        pb.body.setDragX(1100);
        pb.body.setMaxVelocity(180, 700);
        pb.body.setBounce(0);
        this.pushBlocks.add(pb);
      });

      // 7. Moon-Bound Gravity Blocks
      (L.gravityBlocks || []).forEach((g) => {
        const gb = this.physics.add.sprite(g.x, g.y, "gravity_block").setDepth(7);
        gb.body.setSize(38, 38);
        gb.body.setMass(3);
        gb.body.setDragX(1000);
        gb.body.setMaxVelocity(180, 340);
        gb.body.setBounce(0);
        this.gravityBlocks.add(gb);
      });

      // 8. Levers
      (L.levers || []).forEach((lv) => {
        const sp = this.add.image(lv.x, lv.y, "lever_off").setDepth(3);
        sp._id = lv.id;
        sp._active = false;
        this.signalStates[lv.id] = false;
        this.levers.push(sp);
      });

      // 9. Pressure Plates (floor or ceiling)
      (L.plates || []).forEach((pl) => {
        const sp = this.add.image(pl.x, pl.y, "plate_up").setDepth(3);
        if (pl.ceiling) sp.setFlipY(true);
        sp._id = pl.id;
        sp._ceiling = !!pl.ceiling;
        sp._active = false;
        this.signalStates[pl.id] = false;
        this.plates.push(sp);
      });

      // 10. Eclipse Altars
      (L.altars || []).forEach((al) => {
        const sp = this.add.image(al.x, al.y, "eclipse_altar").setDepth(3);
        sp._id = al.id;
        sp._active = false;
        this.signalStates[al.id] = false;
        this.altars.push(sp);
      });

      // 11. Doors
      (L.doors || []).forEach((d) => {
        const key = d.type === "sun" ? "sun_door" : d.type === "eclipse" ? "eclipse_door" : "mech_door";
        const h = d.h || 120;
        const door = this.physics.add.sprite(d.x + 16, d.y + h / 2, key).setDepth(6);
        door.setDisplaySize(32, h);
        door.body.setSize(32, h);
        door.body.setImmovable(true);
        door.body.setAllowGravity(false);
        door._cfg = d;
        door._closedY = d.y + h / 2;
        door._openY = d.y - h / 2 + 8;
        door._isOpen = false;
        this.doors.push(door);
      });

      // 12. Spikes
      (L.spikes || []).forEach((sp) => {
        for (let i = 0; i < (sp.count || 1); i++) {
          const s = this.spikesGroup.create(sp.x + i * 40 + 20, sp.y + 11, "spikes").setDepth(4);
          s.body.setSize(34, 14);
          s.body.setOffset(3, 8);
        }
      });

      // 13. Moving Saw-Gear Traps
      (L.saws || []).forEach((sw) => {
        const saw = this.physics.add.sprite(sw.x, sw.y, "saw_trap").setDepth(8);
        saw.body.setCircle(18, 4, 4);
        saw.body.setAllowGravity(false);
        saw.body.setImmovable(true);
        saw._cfg = {
          startX: sw.x,
          startY: sw.y,
          toX: sw.toX,
          toY: sw.toY,
          speed: sw.speed || 130,
          goingToEnd: true,
        };
        this.saws.push(saw);
      });

      // 14. Checkpoints
      (L.checkpoints || []).forEach((cp) => {
        const sp = this.physics.add.sprite(cp.x, cp.y, "checkpoint_off").setDepth(3);
        sp.body.setAllowGravity(false);
        sp.body.setImmovable(true);
        sp._lit = false;
        this.checkpoints.push(sp);
      });

      // 15. Ancient Energy Crystals (3 per level)
      (L.crystals || []).forEach((cr, idx) => {
        const sp = this.physics.add.sprite(cr.x, cr.y, "crystal").setDepth(8);
        sp.body.setAllowGravity(false);
        sp.body.setSize(26, 30);
        sp._baseY = cr.y;
        sp._idx = idx;
        sp._collected = false;
        this.crystals.push(sp);
      });

      // 16. Exit Portal
      const pt = L.portal;
      this.portal = this.physics.add.sprite(pt.x, pt.y, "portal").setDepth(3);
      this.portal.body.setAllowGravity(false);
      this.portal.body.setSize(42, 74);
      this.portalGlow = this.add.circle(pt.x, pt.y, 44, 0x7ae9ff, 0.18).setDepth(2);
    }

    _createPlayer() {
      const sp = this.levelData.spawn;
      this.player = this.physics.add.sprite(sp.x, sp.y, "player", 0).setDepth(10);
      this.player.body.setSize(24, 46);
      this.player.body.setOffset(10, 8);
      this.player.body.setMaxVelocity(280, 820);
      this.player.setCollideWorldBounds(false);

      // Subtle celestial aura ring around Archimedes
      this.playerAura = this.add.circle(sp.x, sp.y, 28, 0xf5c351, 0.14).setDepth(9);
    }

    _setupCollisions() {
      // Player collisions
      this.physics.add.collider(this.player, this.solidsGroup);
      this.sunPlatforms.forEach((p) => this.physics.add.collider(this.player, p));
      this.moonPlatforms.forEach((p) => this.physics.add.collider(this.player, p));
      this.movingPlatforms.forEach((p) => {
        this.physics.add.collider(this.player, p, (rider, plat) => {
          if (rider.body.touching.down && plat.body.touching.up) {
            rider.x += plat.body.deltaX();
          }
        });
      });
      this.doors.forEach((d) => this.physics.add.collider(this.player, d));

      // Falling blocks trigger on top touch
      this.fallingBlocks.forEach((fb) => {
        this.physics.add.collider(this.player, fb, () => {
          if (fb._state === "idle" && this.player.body.touching.down && fb.body.touching.up) {
            this._triggerFallingBlock(fb);
          }
        });
      });

      // Push & Gravity blocks collisions
      const blockGroups = [this.pushBlocks, this.gravityBlocks];
      blockGroups.forEach((grp) => {
        this.physics.add.collider(grp, this.solidsGroup);
        this.sunPlatforms.forEach((p) => this.physics.add.collider(grp, p));
        this.moonPlatforms.forEach((p) => this.physics.add.collider(grp, p));
        this.movingPlatforms.forEach((p) => {
          this.physics.add.collider(grp, p, (rider, plat) => {
            if (rider.body.touching.down && plat.body.touching.up) {
              rider.x += plat.body.deltaX();
            }
          });
        });
        this.doors.forEach((d) => this.physics.add.collider(grp, d));
        this.physics.add.collider(this.player, grp, this._onPlayerTouchBlock, null, this);
      });
      this.physics.add.collider(this.pushBlocks, this.pushBlocks);
      this.physics.add.collider(this.gravityBlocks, this.gravityBlocks);
      this.physics.add.collider(this.pushBlocks, this.gravityBlocks);

      // Hazards
      this.physics.add.overlap(this.player, this.spikesGroup, () => this._damagePlayer(false), null, this);
      this.saws.forEach((saw) => {
        this.physics.add.overlap(this.player, saw, () => this._damagePlayer(false), null, this);
      });

      // Checkpoints, Crystals, Portal
      this.checkpoints.forEach((cp) => {
        this.physics.add.overlap(this.player, cp, () => this._activateCheckpoint(cp), null, this);
      });
      this.crystals.forEach((cr) => {
        this.physics.add.overlap(this.player, cr, () => this._collectCrystal(cr), null, this);
      });
      this.physics.add.overlap(this.player, this.portal, () => this._completeLevel(), null, this);
    }

    _onPlayerTouchBlock(player, block) {
      // Smooth push assist when pressing horizontally against a block on ground
      if (player.body.touching.right && block.body.touching.left) {
        block.body.setVelocityX(125);
      } else if (player.body.touching.left && block.body.touching.right) {
        block.body.setVelocityX(-125);
      }
    }

    _setupKeyboard() {
      this.keys = this.input.keyboard.addKeys({
        left: Phaser.Input.Keyboard.KeyCodes.LEFT,
        right: Phaser.Input.Keyboard.KeyCodes.RIGHT,
        up: Phaser.Input.Keyboard.KeyCodes.UP,
        a: Phaser.Input.Keyboard.KeyCodes.A,
        d: Phaser.Input.Keyboard.KeyCodes.D,
        w: Phaser.Input.Keyboard.KeyCodes.W,
        space: Phaser.Input.Keyboard.KeyCodes.SPACE,
        e: Phaser.Input.Keyboard.KeyCodes.E,
        f: Phaser.Input.Keyboard.KeyCodes.F,
        q: Phaser.Input.Keyboard.KeyCodes.Q,
        shift: Phaser.Input.Keyboard.KeyCodes.SHIFT,
        x: Phaser.Input.Keyboard.KeyCodes.X,
        c: Phaser.Input.Keyboard.KeyCodes.C,
      });

      this.input.keyboard.on("keydown-Q", () => this.toggleBaseMode());
      this.input.keyboard.on("keydown-SHIFT", () => this.toggleBaseMode());
      this.input.keyboard.on("keydown-X", () => this.triggerEclipse());
      this.input.keyboard.on("keydown-C", () => this.triggerEclipse());
      this.input.keyboard.on("keydown-E", () => this.triggerInteract());
      this.input.keyboard.on("keydown-F", () => this.triggerInteract());
      this.input.keyboard.on("keydown-P", () => global.GameUI && global.GameUI.togglePause());
      this.input.keyboard.on("keydown-ESC", () => global.GameUI && global.GameUI.togglePause());
      this.input.keyboard.on("keydown-R", () => global.GameUI && global.GameUI.restartLevel());
    }

    _updateCameraZoom() {
      if (!this.cameras || !this.cameras.main) return;
      const w = this.scale.width;
      const h = this.scale.height;
      // Frame comfortable temple view on both landscape and portrait phones
      const zoomX = w / 900;
      const zoomY = h / 520;
      const zoom = Phaser.Math.Clamp(Math.min(zoomX, zoomY), 0.56, 1.35);
      this.cameras.main.setZoom(zoom);
    }

    isSunActive() {
      return this.eclipseActive || this.baseMode === "sun";
    }

    isMoonActive() {
      return this.eclipseActive || this.baseMode === "moon";
    }

    isSignalActive(id) {
      return !!this.signalStates[id];
    }

    toggleBaseMode() {
      if (this.isLevelOver || this.isPaused) return;
      this.baseMode = this.baseMode === "sun" ? "moon" : "sun";
      global.AudioEngine.playModeSwitch(this.baseMode);
      if (!this.eclipseActive) {
        global.AudioEngine.setMood(this.baseMode);
      }
      this._applyModeVisuals(true);
      this._syncHUD();
    }

    triggerEclipse() {
      if (this.isLevelOver || this.isPaused) return;
      if (this.eclipseActive) return;
      if (this.eclipseCooldown > 0 || this.eclipseEnergy < 25) {
        this._emitToast("Eclipse energy recharging!", 1400);
        return;
      }
      this.eclipseActive = true;
      global.AudioEngine.playEclipse();
      global.AudioEngine.setMood("eclipse");
      this.cameras.main.flash(260, 200, 140, 255, false);
      this._spawnBurst(this.player.x, this.player.y, 0xd89eff, 18);
      this._applyModeVisuals(true);
      this._syncHUD();
    }

    triggerInteract() {
      if (this.isLevelOver || this.isPaused) return;
      this.interactTimer = 0.22;

      // Check levers
      for (const lv of this.levers) {
        if (Phaser.Math.Distance.Between(this.player.x, this.player.y, lv.x, lv.y) < 68) {
          lv._active = !lv._active;
          this.signalStates[lv._id] = lv._active;
          lv.setTexture(lv._active ? "lever_on" : "lever_off");
          global.AudioEngine.playDoor();
          this._spawnBurst(lv.x, lv.y - 10, 0x6dffb8, 10);
          return;
        }
      }

      // Check Eclipse Altars
      for (const al of this.altars) {
        if (Phaser.Math.Distance.Between(this.player.x, this.player.y, al.x, al.y) < 76) {
          if (al._active) return;
          if (this.eclipseActive) {
            al._active = true;
            this.signalStates[al._id] = true;
            al.setTint(0xffe58f);
            global.AudioEngine.playPuzzleSolved();
            this._spawnBurst(al.x, al.y - 16, 0xffe58f, 22);
            this._emitToast("Eclipse Seal Awakened!", 2200);
          } else {
            global.AudioEngine.playClick();
            this._emitToast("Requires ECLIPSE MODE to awaken this Altar!", 2200);
          }
          return;
        }
      }
    }

    setPausedState(paused) {
      this.isPaused = paused;
      this.physics.world.isPaused = paused;
    }

    _applyModeVisuals(withBurst) {
      const sunOn = this.isSunActive();
      const moonOn = this.isMoonActive();

      // Platforms solid/ghost state
      this.sunPlatforms.forEach((p) => {
        p.body.enable = sunOn;
        p.setAlpha(sunOn ? 1 : 0.22);
      });
      this.moonPlatforms.forEach((p) => {
        p.body.enable = moonOn;
        p.setAlpha(moonOn ? 1 : p._invisibleInSun ? 0.03 : 0.2);
      });

      // Gravity blocks tint & gravity inversion
      this.gravityBlocks.children.iterate((gb) => {
        if (!gb) return;
        if (moonOn) {
          gb.body.setGravityY(-1550); // net -500 upward
          gb.setTint(0xbce8ff);
        } else {
          gb.body.setGravityY(0); // net +1050 downward
          gb.clearTint();
        }
      });

      // Aura & Screen tint
      if (this.eclipseActive) {
        this.playerAura.setFillStyle(0xc887ff, 0.28);
        this.modeTintOverlay.setFillStyle(0x9b4dff, 0.09);
      } else if (this.baseMode === "sun") {
        this.playerAura.setFillStyle(0xf5c351, 0.18);
        this.modeTintOverlay.setFillStyle(0xf5c351, 0.035);
      } else {
        this.playerAura.setFillStyle(0x9fd7ff, 0.2);
        this.modeTintOverlay.setFillStyle(0x2855a8, 0.08);
      }

      if (withBurst && this.player) {
        const col = this.eclipseActive ? 0xd89eff : this.baseMode === "sun" ? 0xf5c351 : 0x9fd7ff;
        this._spawnBurst(this.player.x, this.player.y, col, 10);
      }
    }

    _triggerFallingBlock(fb) {
      fb._state = "shaking";
      this.tweens.add({
        targets: fb,
        x: fb._origin.x + 3,
        duration: 55,
        yoyo: true,
        repeat: 6,
        onComplete: () => {
          if (!fb.scene) return;
          fb._state = "falling";
          fb.body.setImmovable(false);
          fb.body.setAllowGravity(true);
          this.time.delayedCall(2800, () => {
            if (!fb.scene) return;
            fb.body.setAllowGravity(false);
            fb.body.setImmovable(true);
            fb.body.setVelocity(0, 0);
            fb.setPosition(fb._origin.x, fb._origin.y);
            fb._state = "idle";
          });
        },
      });
    }

    _activateCheckpoint(cp) {
      if (cp._lit) return;
      cp._lit = true;
      cp.setTexture("checkpoint_on");
      this.respawnPoint = { x: cp.x, y: cp.y - 14 };
      if (this.hearts < 3) {
        this.hearts = Math.min(3, this.hearts + 1);
      }
      global.AudioEngine.playCheckpoint();
      this._spawnBurst(cp.x, cp.y - 16, 0xffe066, 14);
      this._emitToast("Checkpoint Ignited!", 1800);
      this._syncHUD();
    }

    _collectCrystal(cr) {
      if (cr._collected) return;
      cr._collected = true;
      cr.disableBody(true, true);
      this.collectedCrystals = Math.min(3, this.collectedCrystals + 1);
      this.eclipseEnergy = Math.min(100, this.eclipseEnergy + 40);
      global.AudioEngine.playCrystal();
      this._spawnBurst(cr.x, cr.y, 0x7ae9ff, 18);
      this._syncHUD();
    }

    _damagePlayer(fromFall) {
      if (this.isLevelOver || this.invulnTimer > 0) return;
      this.hearts -= 1;
      global.AudioEngine.playHurt();
      this.cameras.main.shake(180, 0.009);
      this.cameras.main.flash(180, 255, 70, 90, false);

      if (this.hearts <= 0) {
        this.hearts = 0;
        this._syncHUD();
        this.isLevelOver = true;
        this.physics.world.isPaused = true;
        if (global.GameUI) global.GameUI.showGameOver();
        return;
      }

      this.invulnTimer = 1.25;
      if (fromFall) {
        this.player.setPosition(this.respawnPoint.x, this.respawnPoint.y);
        this.player.body.setVelocity(0, 0);
      } else {
        this.player.body.setVelocityY(-340);
      }
      this._syncHUD();
    }

    _completeLevel() {
      if (this.isLevelOver) return;
      this.isLevelOver = true;
      this.physics.world.isPaused = true;

      global.GameStorage.recordLevelComplete(this.levelId, this.collectedCrystals, this.elapsedSec);
      this._spawnBurst(this.portal.x, this.portal.y, 0xffe58f, 26);

      if (this.levelId >= 10) {
        global.AudioEngine.playVictory();
        if (global.GameUI) global.GameUI.showVictory();
      } else {
        global.AudioEngine.playLevelComplete();
        if (global.GameUI) {
          global.GameUI.showLevelComplete(this.levelData, this.collectedCrystals, this.elapsedSec);
        }
      }
    }

    _spawnBurst(x, y, color, count) {
      for (let i = 0; i < count; i++) {
        const p = this.add.image(x, y, "particle_glow").setTint(color).setScale(0.75).setDepth(22);
        const angle = Phaser.Math.FloatBetween(0, Math.PI * 2);
        const dist = Phaser.Math.FloatBetween(24, 72);
        this.tweens.add({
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

    _emitToast(text, durationMs) {
      if (global.GameUI) global.GameUI.showToast(text, durationMs);
    }

    _syncHUD() {
      if (!global.GameUI) return;
      global.GameUI.updateHUD({
        levelId: this.levelId,
        levelName: this.levelData.name,
        hearts: this.hearts,
        crystals: this.collectedCrystals,
        mode: this.eclipseActive ? "eclipse" : this.baseMode,
        baseMode: this.baseMode,
        eclipseActive: this.eclipseActive,
        energy: this.eclipseEnergy,
        cooldown: this.eclipseCooldown,
        elapsedSec: this.elapsedSec,
      });
    }

    update(time, delta) {
      if (this.isLevelOver || this.isPaused) return;
      const dt = Math.min(delta / 1000, 0.05);
      this.elapsedSec += dt;

      // 1. Update Eclipse Energy & Cooldown
      if (this.eclipseActive) {
        this.eclipseEnergy -= ECLIPSE_DRAIN_PER_SEC * dt;
        if (this.eclipseEnergy <= 0) {
          this.eclipseEnergy = 0;
          this.eclipseActive = false;
          this.eclipseCooldown = ECLIPSE_COOLDOWN_SEC;
          global.AudioEngine.setMood(this.baseMode);
          this._applyModeVisuals(true);
        }
      } else {
        if (this.eclipseCooldown > 0) {
          this.eclipseCooldown = Math.max(0, this.eclipseCooldown - dt);
        }
        if (this.eclipseEnergy < 100) {
          this.eclipseEnergy = Math.min(100, this.eclipseEnergy + ECLIPSE_REGEN_PER_SEC * dt);
        }
      }

      // 2. Player Movement (Keyboard + Touch unified)
      const ti = global.GameInput || {};
      const moveLeft = ti.left || this.keys.left.isDown || this.keys.a.isDown;
      const moveRight = ti.right || this.keys.right.isDown || this.keys.d.isDown;
      const jumpHeld = ti.jump || this.keys.up.isDown || this.keys.w.isDown || this.keys.space.isDown;

      if (moveLeft && !moveRight) {
        this.player.body.setVelocityX(-MOVE_SPEED);
        this.player.setFlipX(true);
      } else if (moveRight && !moveLeft) {
        this.player.body.setVelocityX(MOVE_SPEED);
        this.player.setFlipX(false);
      } else {
        this.player.body.setVelocityX(0);
      }

      const onGround = this.player.body.blocked.down || this.player.body.touching.down;
      if (onGround) {
        this.coyoteTimer = 0.11;
      } else {
        this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);
      }

      if (jumpHeld && !this._prevJumpHeld) {
        this.jumpBufferTimer = 0.13;
      } else {
        this.jumpBufferTimer = Math.max(0, this.jumpBufferTimer - dt);
      }
      this._prevJumpHeld = jumpHeld;

      if (this.jumpBufferTimer > 0 && this.coyoteTimer > 0) {
        this.player.body.setVelocityY(JUMP_VEL);
        this.jumpBufferTimer = 0;
        this.coyoteTimer = 0;
        global.AudioEngine.playJump();
        this._spawnBurst(this.player.x, this.player.y + 22, 0xe8e2d0, 5);
      }

      // Invulnerability blink
      if (this.invulnTimer > 0) {
        this.invulnTimer = Math.max(0, this.invulnTimer - dt);
        this.player.setAlpha(Math.floor(this.invulnTimer * 16) % 2 === 0 ? 0.45 : 1);
      } else {
        this.player.setAlpha(1);
      }

      // Player animation
      if (this.interactTimer > 0) {
        this.interactTimer -= dt;
        this.player.anims.play("arch_interact", true);
      } else if (!onGround) {
        this.player.anims.play("arch_jump", true);
      } else if (Math.abs(this.player.body.velocity.x) > 15) {
        this.player.anims.play("arch_run", true);
      } else {
        this.player.anims.play("arch_idle", true);
      }

      this.playerAura.setPosition(this.player.x, this.player.y);

      // Abyss fall check
      if (this.player.y > this.levelData.height + 50) {
        this._damagePlayer(true);
      }

      // 3. Pressure Plates Evaluation
      const dynamicBodies = [this.player];
      this.pushBlocks.children.iterate((b) => b && dynamicBodies.push(b));
      this.gravityBlocks.children.iterate((g) => g && dynamicBodies.push(g));

      this.plates.forEach((pl) => {
        const prev = pl._active;
        const px = pl.x;
        const py = pl.y;
        let pressed = false;
        for (const obj of dynamicBodies) {
          if (Math.abs(obj.x - px) < 34 && Math.abs(obj.y - py) < 36) {
            pressed = true;
            break;
          }
        }
        pl._active = pressed;
        this.signalStates[pl._id] = pressed;
        if (pressed !== prev) {
          pl.setTexture(pressed ? "plate_down" : "plate_up");
          global.AudioEngine.playDoor();
        }
      });

      // 4. Doors Update
      this.doors.forEach((door) => {
        const cfg = door._cfg;
        let shouldOpen = false;
        if (cfg.type === "mech") {
          shouldOpen = this.isSignalActive(cfg.linkId);
        } else if (cfg.type === "sun") {
          shouldOpen = this.isSunActive() && (!cfg.linkId || this.isSignalActive(cfg.linkId));
        } else if (cfg.type === "eclipse") {
          shouldOpen = cfg.linkId ? this.isSignalActive(cfg.linkId) : this.eclipseActive;
        }

        if (shouldOpen !== door._isOpen) {
          door._isOpen = shouldOpen;
          door.body.enable = !shouldOpen;
          this.tweens.add({
            targets: door,
            y: shouldOpen ? door._openY : door._closedY,
            duration: 320,
            ease: "Cubic.easeOut",
          });
        }
      });

      // 5. Moving Platforms / Gear Shuttles
      this.movingPlatforms.forEach((mp) => {
        const c = mp._cfg;
        const modeOk =
          c.mode === "always" ||
          (c.mode === "sun" && this.isSunActive()) ||
          (c.mode === "moon" && this.isMoonActive());
        const linkOk = !c.linkId || this.isSignalActive(c.linkId);

        if (!modeOk || !linkOk) {
          mp.body.setVelocity(0, 0);
          return;
        }
        const tx = c.goingToEnd ? c.toX : c.startX;
        const ty = c.goingToEnd ? c.toY : c.startY;
        const dist = Phaser.Math.Distance.Between(mp.x, mp.y, tx, ty);
        if (dist < 5) {
          c.goingToEnd = !c.goingToEnd;
          mp.body.setVelocity(0, 0);
        } else {
          const angle = Phaser.Math.Angle.Between(mp.x, mp.y, tx, ty);
          mp.body.setVelocity(Math.cos(angle) * c.speed, Math.sin(angle) * c.speed);
        }
      });

      // 6. Moving Saw Traps
      this.saws.forEach((saw) => {
        saw.rotation += 7.5 * dt;
        const c = saw._cfg;
        const tx = c.goingToEnd ? c.toX : c.startX;
        const ty = c.goingToEnd ? c.toY : c.startY;
        const dist = Phaser.Math.Distance.Between(saw.x, saw.y, tx, ty);
        if (dist < 5) {
          c.goingToEnd = !c.goingToEnd;
        }
        const angle = Phaser.Math.Angle.Between(saw.x, saw.y, tx, ty);
        saw.body.setVelocity(Math.cos(angle) * c.speed, Math.sin(angle) * c.speed);
      });

      // 7. Decorative Gears, Crystals Bobbing, Portal Pulse
      this.gears.forEach((g) => {
        g.rotation += g._dir * 0.7 * dt;
      });
      this.crystals.forEach((cr) => {
        if (!cr._collected) {
          cr.y = cr._baseY + Math.sin(time * 0.004 + cr._idx) * 5;
        }
      });
      this.portalGlow.setScale(1 + Math.sin(time * 0.005) * 0.12);

      // 8. Contextual Interact Prompt & Tutorials
      let nearInteractable = null;
      for (const lv of this.levers) {
        if (Phaser.Math.Distance.Between(this.player.x, this.player.y, lv.x, lv.y) < 68) {
          nearInteractable = { x: lv.x, y: lv.y - 34, label: "PULL LEVER" };
          break;
        }
      }
      if (!nearInteractable) {
        for (const al of this.altars) {
          if (!al._active && Phaser.Math.Distance.Between(this.player.x, this.player.y, al.x, al.y) < 76) {
            nearInteractable = {
              x: al.x,
              y: al.y - 44,
              label: this.eclipseActive ? "AWAKEN ALTAR" : "NEED ECLIPSE",
            };
            break;
          }
        }
      }
      if (nearInteractable) {
        this.interactHint.setText(nearInteractable.label).setPosition(nearInteractable.x, nearInteractable.y).setVisible(true);
      } else {
        this.interactHint.setVisible(false);
      }

      // Trigger spatial tutorials once
      (this.levelData.tutorial || []).forEach((tut, idx) => {
        if (!this.shownTutorials.has(idx) && this.player.x >= tut.x) {
          this.shownTutorials.add(idx);
          this._emitToast(tut.text, 4200);
        }
      });

      this._syncHUD();
    }
  }

  global.GameScene = GameScene;
})(window);
