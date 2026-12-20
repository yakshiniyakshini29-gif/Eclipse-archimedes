/**
 * Interactive Switch & Door Mechanism System for Eclipse Archimedes.
 * Handles Energy Switches, Multi-Switch Mechanisms, Locked Doors, Timed Doors,
 * and visual/audio interaction feedback.
 */
import { PLAYER_CONFIG, TEXTURE_KEYS } from "../config/constants.js";
import { AudioEngine } from "../services/audio.js";
import { spawnBurst } from "../utils/fx.js";

const MODE_COLORS = Object.freeze({
  sun: 0xf5c351,
  moon: 0x9fd7ff,
  eclipse: 0xc887ff,
  any: 0x72f2ff,
});

export const MechanismSystem = {
  buildEnergySwitches(scene, configs, signalStates) {
    const list = [];
    (configs || []).forEach((cfg) => {
      const req = cfg.requireMode || "any"; // "sun" | "moon" | "eclipse" | "any"
      const sp = scene.add.image(cfg.x, cfg.y, TEXTURE_KEYS.ENERGY_SWITCH_OFF).setDepth(4);
      sp.setInteractive({ useHandCursor: true });
      const glow = scene.add
        .circle(cfg.x, cfg.y - 8, 18, MODE_COLORS[req] || 0x72f2ff, 0.14)
        .setStrokeStyle(1.8, MODE_COLORS[req] || 0x72f2ff, 0.65)
        .setDepth(3);

      sp._id = cfg.id;
      sp._requireMode = req;
      sp._active = false;
      sp._timedReset = !!cfg.timedReset;
      sp._glow = glow;
      signalStates[cfg.id] = false;

      sp.on("pointerdown", () => {
        if (scene.isLevelOver || scene.isPaused || !scene.playerController) return;
        const dist = Phaser.Math.Distance.Between(
          scene.playerController.x,
          scene.playerController.y,
          sp.x,
          sp.y
        );
        if (dist <= PLAYER_CONFIG.ENERGY_SWITCH_RANGE + 32) {
          this.tryActivateEnergySwitch(scene, sp, signalStates, {
            sunActive: scene.isSunActive(),
            moonActive: scene.isMoonActive(),
            eclipseActive: scene.eclipseActive,
            onToast: (msg, ms) => scene.onGearToast && scene.onGearToast(msg, ms),
          });
        } else if (scene.onGearToast) {
          scene.onGearToast("Move closer to charge this Energy Switch!", 1200);
        }
      });

      list.push(sp);
    });
    return list;
  },

  buildMultiMechanisms(scene, configs, signalStates) {
    const list = [];
    (configs || []).forEach((cfg) => {
      const links = Array.isArray(cfg.links) ? [...cfg.links] : [];
      const mode = cfg.mode || "all"; // "all" | "any" | "count"
      const requiredCount =
        mode === "any" ? 1 : mode === "count" ? Math.max(1, cfg.requiredCount || links.length) : links.length;

      signalStates[cfg.id] = false;

      const gfx = scene.add.graphics().setDepth(3);
      const label = scene.add
        .text(cfg.x, cfg.y, `0/${requiredCount}`, {
          fontSize: "11px",
          fontStyle: "bold",
          color: "#ffe58f",
          backgroundColor: "#14182e",
          padding: { x: 6, y: 2 },
        })
        .setOrigin(0.5)
        .setDepth(5);

      list.push({
        id: cfg.id,
        x: cfg.x,
        y: cfg.y,
        links,
        mode,
        requiredCount,
        activeCount: 0,
        solved: false,
        gfx,
        label,
      });
    });
    return list;
  },

  decorateDoors(scene, doors) {
    (doors || []).forEach((door) => {
      const cfg = door._cfg;
      door._isLockedType = cfg.type === "locked" || !!cfg.locked;
      door._isTimedType = cfg.type === "timed" || (cfg.timedSec || 0) > 0;
      door._isLaserType = cfg.type === "laser";
      door._timedDuration = cfg.timedSec || 6.0;
      door._timeRemaining = 0;
      door._lastTickCeil = 0;
      door._lastBumpWarn = 0;

      if (door._isLockedType) {
        door._statusBadge = scene.add
          .text(door.x, door._closedY - (cfg.h || 120) / 2 - 12, "LOCKED", {
            fontSize: "10px",
            fontStyle: "bold",
            color: "#ffd6dc",
            backgroundColor: "#4a1826",
            padding: { x: 5, y: 2 },
          })
          .setOrigin(0.5)
          .setDepth(8);
      } else if (door._isLaserType) {
        door._statusBadge = scene.add
          .text(door.x, door._closedY - (cfg.h || 120) / 2 - 12, "LASER", {
            fontSize: "10px",
            fontStyle: "bold",
            color: "#ff9fb2",
            backgroundColor: "#142238",
            padding: { x: 5, y: 2 },
          })
          .setOrigin(0.5)
          .setDepth(8);
      } else if (door._isTimedType) {
        door._timerGfx = scene.add.graphics().setDepth(8);
        door._statusBadge = scene.add
          .text(door.x, door._closedY - (cfg.h || 120) / 2 - 16, `${door._timedDuration.toFixed(1)}s`, {
            fontSize: "10px",
            fontStyle: "bold",
            color: "#9ef3ff",
            backgroundColor: "#12293d",
            padding: { x: 5, y: 2 },
          })
          .setOrigin(0.5)
          .setDepth(8);
      }
    });
  },

  _checkEnergyModeMatch(req, { sunActive, moonActive, eclipseActive }) {
    if (req === "sun") return sunActive;
    if (req === "moon") return moonActive;
    if (req === "eclipse") return eclipseActive;
    return true;
  },

  tryActivateEnergySwitch(scene, es, signalStates, { sunActive, moonActive, eclipseActive, onToast }) {
    if (!es) return false;
    const req = es._requireMode || "any";
    const ok = this._checkEnergyModeMatch(req, { sunActive, moonActive, eclipseActive });
    const color = MODE_COLORS[req] || 0x72f2ff;

    if (!ok) {
      AudioEngine.playDoorLocked();
      spawnBurst(scene, es.x, es.y - 10, 0xff6b7a, 8);
      if (onToast) {
        onToast(`Switch requires ${req.toUpperCase()} energy!`, 1800);
      }
      return true;
    }

    if (es._active && !es._timedReset) {
      // Allow pulsing feedback if already active
      AudioEngine.playEnergySwitch(req);
      spawnBurst(scene, es.x, es.y - 12, color, 8);
      return true;
    }

    es._active = true;
    signalStates[es._id] = true;
    es.setTexture(TEXTURE_KEYS.ENERGY_SWITCH_ON);
    if (es._glow) {
      es._glow.setFillStyle(color, 0.38);
      scene.tweens.add({
        targets: es._glow,
        scale: 1.45,
        duration: 180,
        yoyo: true,
        ease: "Back.easeOut",
      });
    }
    AudioEngine.playEnergySwitch(req);
    spawnBurst(scene, es.x, es.y - 12, color, 16);
    if (onToast) {
      onToast("Energy Conduit Activated!", 1500);
    }
    return true;
  },

  tryInteractEnergySwitches(scene, energySwitches, px, py, signalStates, ctx) {
    for (const es of energySwitches || []) {
      if (Phaser.Math.Distance.Between(px, py, es.x, es.y) <= PLAYER_CONFIG.ENERGY_SWITCH_RANGE) {
        return this.tryActivateEnergySwitch(scene, es, signalStates, ctx);
      }
    }
    return false;
  },

  getHintForEnergySwitch(energySwitches, px, py, modeCtx) {
    for (const es of energySwitches || []) {
      if (Phaser.Math.Distance.Between(px, py, es.x, es.y) <= PLAYER_CONFIG.ENERGY_SWITCH_RANGE) {
        const req = es._requireMode || "any";
        const ok = this._checkEnergyModeMatch(req, modeCtx);
        let label = "CHARGE SWITCH";
        if (!ok) label = `NEED ${req.toUpperCase()}`;
        else if (req !== "any") label = `CHARGE ${req.toUpperCase()}`;
        return { x: es.x, y: es.y - 38, label };
      }
    }
    return null;
  },

  evaluateMultiMechanisms(scene, multiMechanisms, world, signalStates) {
    if (!multiMechanisms || multiMechanisms.length === 0) return;

    // Build lookup of switch coordinates for linkage lines
    const coordMap = new Map();
    (world.levers || []).forEach((s) => coordMap.set(s._id, { x: s.x, y: s.y }));
    (world.plates || []).forEach((s) => coordMap.set(s._id, { x: s.x, y: s.y }));
    (world.energySwitches || []).forEach((s) => coordMap.set(s._id, { x: s.x, y: s.y }));
    (world.altars || []).forEach((s) => coordMap.set(s._id, { x: s.x, y: s.y }));
    (world.gearPuzzles || []).forEach((p) => {
      if (p.gears && p.gears.length > 0) coordMap.set(p.linkId, { x: p.gears[0].x, y: p.gears[0].y });
    });

    multiMechanisms.forEach((mm) => {
      let count = 0;
      mm.links.forEach((id) => {
        if (signalStates[id]) count += 1;
      });
      mm.activeCount = count;

      const nowSolved = count >= mm.requiredCount;
      const wasSolved = mm.solved;
      mm.solved = nowSolved;
      signalStates[mm.id] = nowSolved;

      if (nowSolved && !wasSolved) {
        AudioEngine.playPuzzleSolved();
        spawnBurst(scene, mm.x, mm.y, 0x6dffb8, 16);
      }

      if (mm.label) {
        mm.label.setText(nowSolved ? `UNLOCKED ${count}/${mm.requiredCount}` : `LOCKS ${count}/${mm.requiredCount}`);
        mm.label.setColor(nowSolved ? "#6dffb8" : "#ffe58f");
      }

      if (mm.gfx) {
        mm.gfx.clear();
        mm.links.forEach((id) => {
          const pt = coordMap.get(id);
          if (!pt) return;
          const active = !!signalStates[id];
          mm.gfx.lineStyle(2, active ? 0x6dffb8 : 0xf5c351, active ? 0.78 : 0.25);
          mm.gfx.lineBetween(pt.x, pt.y, mm.x, mm.y);
        });
      }
    });
  },

  _resetTimedTriggers(linkId, world, signalStates) {
    if (!linkId) return;
    signalStates[linkId] = false;
    (world.levers || []).forEach((lv) => {
      if (lv._id === linkId && lv._active) {
        lv._active = false;
        lv.setTexture(TEXTURE_KEYS.LEVER_OFF);
      }
    });
    (world.energySwitches || []).forEach((es) => {
      if (es._id === linkId && es._active) {
        es._active = false;
        es.setTexture(TEXTURE_KEYS.ENERGY_SWITCH_OFF);
        if (es._glow) {
          es._glow.setFillStyle(MODE_COLORS[es._requireMode] || 0x72f2ff, 0.14);
        }
      }
    });
  },

  onPlayerTouchLockedDoor(scene, door, world, signalStates) {
    if (!door || door._isOpen) return;
    const now = scene.time.now;
    if (now < (door._lastBumpWarn || 0)) return;
    door._lastBumpWarn = now + 900;

    AudioEngine.playDoorLocked();
    if (door._statusBadge) {
      scene.tweens.add({
        targets: door._statusBadge,
        x: door.x + 4,
        duration: 45,
        yoyo: true,
        repeat: 3,
      });
    }

    const cfg = door._cfg;
    let msg = "Door is Locked! Activate the linked mechanism.";
    const mm = (world.multiMechanisms || []).find((m) => m.id === cfg.linkId);
    if (mm) {
      msg = `Locked! Activate ${mm.activeCount}/${mm.requiredCount} mechanisms.`;
    } else if (cfg.type === "sun") {
      msg = "Sun Door! Switch to SUN MODE to open.";
    } else if (cfg.type === "eclipse") {
      msg = "Eclipse Seal! Awaken the linked Eclipse Altar.";
    } else if (cfg.type === "laser") {
      msg = "Laser-Powered Gate! Direct a laser beam into the linked Receiver.";
    } else if (door._isTimedType) {
      msg = "Timed Gate! Pull the linked trigger and sprint through!";
    }
    if (scene.onGearToast) scene.onGearToast(msg, 1800);
  },

  updateDoors(scene, doors, world, worldDt, { sunActive, eclipseActive, timeScale = 1, signalStates }) {
    doors.forEach((door) => {
      const cfg = door._cfg;
      const isSignalActive = (id) => !!signalStates[id];
      const linkSatisfied = Array.isArray(cfg.linkIds)
        ? cfg.linkIds.every((id) => isSignalActive(id))
        : !cfg.linkId || isSignalActive(cfg.linkId);

      let shouldOpen = false;

      if (door._isTimedType) {
        const triggered = Array.isArray(cfg.linkIds)
          ? cfg.linkIds.every((id) => isSignalActive(id))
          : !!(cfg.linkId && isSignalActive(cfg.linkId));

        if (triggered && !door._isOpen) {
          door._timeRemaining = door._timedDuration;
          door._lastTickCeil = Math.ceil(door._timeRemaining);
          shouldOpen = true;
        } else if (door._isOpen) {
          if (triggered && cfg.holdReset) {
            door._timeRemaining = door._timedDuration;
          } else {
            door._timeRemaining = Math.max(0, door._timeRemaining - worldDt);
          }

          const ceilSec = Math.ceil(door._timeRemaining);
          if (door._timeRemaining > 0 && ceilSec < door._lastTickCeil) {
            door._lastTickCeil = ceilSec;
            AudioEngine.playTimerTick(ceilSec <= 2);
          }

          if (door._timeRemaining <= 0) {
            shouldOpen = false;
            this._resetTimedTriggers(cfg.linkId, world, signalStates);
          } else {
            shouldOpen = true;
          }
        }
      } else if (cfg.type === "mech" || cfg.type === "locked" || cfg.type === "laser") {
        shouldOpen = Array.isArray(cfg.linkIds)
          ? cfg.linkIds.every((id) => isSignalActive(id))
          : isSignalActive(cfg.linkId);
      } else if (cfg.type === "sun") {
        shouldOpen = sunActive && linkSatisfied;
      } else if (cfg.type === "eclipse") {
        shouldOpen = cfg.linkId ? isSignalActive(cfg.linkId) : eclipseActive;
      }

      if (shouldOpen !== door._isOpen) {
        door._isOpen = shouldOpen;
        door.body.enable = !shouldOpen;

        if (shouldOpen) {
          AudioEngine.playDoorOpen();
          spawnBurst(scene, door.x, door._closedY, door._isTimedType ? 0x72f2ff : 0x6dffb8, 12);
        } else {
          AudioEngine.playDoorClose();
          spawnBurst(scene, door.x, door._closedY, 0xff7b89, 8);
        }

        scene.tweens.add({
          targets: door,
          y: shouldOpen ? door._openY : door._closedY,
          duration: Math.round(320 / Math.max(0.25, timeScale)),
          ease: "Cubic.easeOut",
        });
      }

      // Update Locked & Timed visual overlays
      if (door._statusBadge) {
        if (door._isLockedType) {
          door._statusBadge.setText(door._isOpen ? "UNLOCKED" : "LOCKED");
          door._statusBadge.setColor(door._isOpen ? "#b7ffdf" : "#ffd6dc");
          door._statusBadge.setBackgroundColor(door._isOpen ? "#174234" : "#4a1826");
        } else if (door._isLaserType) {
          door._statusBadge.setText(door._isOpen ? "POWERED" : "LASER");
          door._statusBadge.setColor(door._isOpen ? "#b7ffdf" : "#ff9fb2");
          door._statusBadge.setBackgroundColor(door._isOpen ? "#174234" : "#142238");
        } else if (door._isTimedType) {
          if (door._isOpen) {
            door._statusBadge.setText(`${door._timeRemaining.toFixed(1)}s`);
            door._statusBadge.setColor(door._timeRemaining <= 2 ? "#ffd6dc" : "#9ef3ff");
          } else {
            door._statusBadge.setText(`TIMED ${door._timedDuration.toFixed(0)}s`);
            door._statusBadge.setColor("#9ef3ff");
          }
        }
      }

      if (door._timerGfx) {
        door._timerGfx.clear();
        const barW = 42;
        const barH = 5;
        const bx = door.x - barW / 2;
        const by = door._closedY - (cfg.h || 120) / 2 - 7;
        const ratio = door._isOpen ? Math.max(0, Math.min(1, door._timeRemaining / door._timedDuration)) : 0;
        door._timerGfx.fillStyle(0x0f1426, 0.85);
        door._timerGfx.fillRect(bx, by, barW, barH);
        if (ratio > 0) {
          door._timerGfx.fillStyle(ratio <= 0.35 ? 0xff6b7a : 0x72f2ff, 1);
          door._timerGfx.fillRect(bx, by, barW * ratio, barH);
        }
      }
    });
  },
};
