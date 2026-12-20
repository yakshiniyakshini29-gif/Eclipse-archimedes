/**
 * Interactive Mechanical Gear Puzzle System for Eclipse Archimedes.
 * Supports multi-size gears (small/medium/large), meshed connections, alternating rotation
 * propagation with tooth-ratio speeds, step-alignment dials, direct & Action controls,
 * and mechanical door signal activation.
 */
import { GEAR_INTERACT_RANGE, GEAR_SIZES } from "../config/constants.js";
import { AudioEngine } from "../services/audio.js";
import { spawnBurst } from "../utils/fx.js";

function stepMod4(val) {
  return ((val % 4) + 4) % 4;
}

export const GearPuzzleSystem = {
  buildPuzzles(scene, puzzleConfigs, signalStates) {
    const puzzles = [];

    (puzzleConfigs || []).forEach((cfg) => {
      const linkId = cfg.linkId || cfg.id;
      signalStates[linkId] = false;

      const gfx = scene.add.graphics().setDepth(3);
      const gearMap = new Map();
      const gears = [];

      (cfg.gears || []).forEach((gCfg) => {
        const sizeSpec = GEAR_SIZES[gCfg.size] || GEAR_SIZES.medium;
        const teeth = gCfg.teeth || sizeSpec.teeth;
        const initialStep = stepMod4(gCfg.angleStep || 0);

        const sprite = scene.add
          .image(gCfg.x, gCfg.y, sizeSpec.texture)
          .setDepth(4)
          .setAlpha(0.95);

        if (gCfg.interactive) {
          sprite.setInteractive({ useHandCursor: true });
        }

        const node = {
          id: gCfg.id,
          x: gCfg.x,
          y: gCfg.y,
          size: gCfg.size || "medium",
          radius: sizeSpec.radius,
          teeth,
          baseSpeed: sizeSpec.baseSpeed,
          connectedTo: Array.isArray(gCfg.connectedTo) ? [...gCfg.connectedTo] : [],
          interactive: !!gCfg.interactive,
          control: gCfg.control || "reverse", // "reverse" | "step"
          dir: gCfg.dir !== undefined ? gCfg.dir : 0, // -1 | 0 | 1
          angularVel: 0,
          targetDir: gCfg.targetDir !== undefined ? gCfg.targetDir : null,
          angleStep: initialStep,
          visualDialAngle: initialStep * 90,
          targetStep: gCfg.targetStep !== undefined ? stepMod4(gCfg.targetStep) : null,
          showAlignRing: !!gCfg.showAlignRing,
          isDriver: gCfg.control === "reverse" || !!gCfg.isDriver,
          isOutput: !!gCfg.isOutput,
          sprite,
          _dialTween: null,
        };

        if (node.showAlignRing && node.dir === 0) {
          sprite.setAngle(node.visualDialAngle);
        }

        gearMap.set(node.id, node);
        gears.push(node);
      });

      const puzzle = {
        id: cfg.id,
        name: cfg.name || "Mechanical Gear Lock",
        linkId,
        gears,
        gearMap,
        gfx,
        solved: false,
      };

      // Bind direct click/tap interaction on interactive gears when player is nearby
      gears.forEach((node) => {
        if (!node.interactive) return;
        node.sprite.on("pointerdown", () => {
          if (scene.isLevelOver || scene.isPaused || !scene.playerController) return;
          const dist = Phaser.Math.Distance.Between(
            scene.playerController.x,
            scene.playerController.y,
            node.x,
            node.y
          );
          if (dist <= GEAR_INTERACT_RANGE + 36) {
            this.interactGear(scene, puzzle, node, signalStates, (msg, ms) => {
              if (scene.onGearToast) scene.onGearToast(msg, ms);
            });
          } else if (scene.onGearToast) {
            scene.onGearToast("Move closer to turn this gear!", 1200);
          }
        });
      });

      this._propagateRotation(puzzle);
      this._evaluatePuzzle(scene, puzzle, signalStates, false);
      this._drawPuzzleOverlay(puzzle);
      puzzles.push(puzzle);
    });

    return puzzles;
  },

  /**
   * Propagates alternating rotation direction and tooth-ratio speed from driver gears across all connected gears.
   */
  _propagateRotation(puzzle) {
    const drivers = puzzle.gears.filter((g) => g.isDriver && g.dir !== 0);
    if (drivers.length === 0) {
      puzzle.gears.forEach((g) => {
        g.dir = 0;
        g.angularVel = 0;
      });
      return;
    }

    const visited = new Set();
    const queue = [];

    drivers.forEach((drv) => {
      drv.angularVel = drv.dir * drv.baseSpeed;
      visited.add(drv.id);
      queue.push(drv);
    });

    while (queue.length > 0) {
      const cur = queue.shift();
      for (const nextId of cur.connectedTo) {
        const nxt = puzzle.gearMap.get(nextId);
        if (!nxt || visited.has(nxt.id)) continue;
        nxt.dir = -cur.dir;
        nxt.angularVel = -cur.angularVel * (cur.teeth / nxt.teeth);
        visited.add(nxt.id);
        queue.push(nxt);
      }
    }
  },

  /**
   * Propagates stepped quadrant rotation (+1 step on source, -1 on odd-hop neighbors, +1 on even-hop neighbors).
   */
  _propagateStep(scene, puzzle, startGear) {
    const visited = new Set([startGear.id]);
    const queue = [{ node: startGear, delta: 1 }];

    while (queue.length > 0) {
      const { node, delta } = queue.shift();
      node.angleStep = stepMod4(node.angleStep + delta);
      const targetAngle = node.visualDialAngle + delta * 90;

      if (node._dialTween) {
        node._dialTween.stop();
        node._dialTween = null;
      }

      node._dialTween = scene.tweens.add({
        targets: node,
        visualDialAngle: targetAngle,
        duration: 180,
        ease: "Back.easeOut",
        onUpdate: () => {
          if (node.dir === 0 && node.sprite && node.sprite.scene) {
            node.sprite.setAngle(node.visualDialAngle);
          }
        },
        onComplete: () => {
          node.visualDialAngle = node.angleStep * 90;
          if (node.dir === 0 && node.sprite && node.sprite.scene) {
            node.sprite.setAngle(node.visualDialAngle);
          }
        },
      });

      for (const nextId of node.connectedTo) {
        const nxt = puzzle.gearMap.get(nextId);
        if (!nxt || visited.has(nxt.id)) continue;
        visited.add(nxt.id);
        queue.push({ node: nxt, delta: -delta });
      }
    }
  },

  _isGearMatched(node) {
    const dirOk = node.targetDir === null || node.dir === node.targetDir;
    const stepOk = node.targetStep === null || node.angleStep === node.targetStep;
    return dirOk && stepOk;
  },

  _evaluatePuzzle(scene, puzzle, signalStates, playFeedback = true) {
    const allMatched = puzzle.gears.every((g) => this._isGearMatched(g));
    const wasSolved = puzzle.solved;
    puzzle.solved = allMatched;
    signalStates[puzzle.linkId] = allMatched;

    if (allMatched && !wasSolved && playFeedback) {
      AudioEngine.playPuzzleSolved();
      puzzle.gears.forEach((g) => {
        spawnBurst(scene, g.x, g.y, 0x6dffb8, 10);
      });
      if (scene.onGearToast) {
        scene.onGearToast(`${puzzle.name} Unlocked!`, 2200);
      }
    }
  },

  interactGear(scene, puzzle, node, signalStates, onToast) {
    if (!node || !node.interactive) return false;

    if (node.control === "reverse") {
      node.dir = node.dir === 1 ? -1 : 1;
      this._propagateRotation(puzzle);
      AudioEngine.playDoor();
      spawnBurst(scene, node.x, node.y, 0xf5c351, 10);
      if (onToast) {
        onToast(`Gear reversed (${node.dir === 1 ? "CW ↻" : "CCW ↺"})`, 1100);
      }
    } else if (node.control === "step") {
      this._propagateStep(scene, puzzle, node);
      AudioEngine.playClick();
      spawnBurst(scene, node.x, node.y, 0x7ae9ff, 8);
    }

    this._evaluatePuzzle(scene, puzzle, signalStates, true);
    this._drawPuzzleOverlay(puzzle);
    return true;
  },

  findNearestInteractive(puzzles, px, py) {
    let best = null;
    let bestDist = GEAR_INTERACT_RANGE;
    for (const puzzle of puzzles || []) {
      for (const node of puzzle.gears) {
        if (!node.interactive) continue;
        const d = Phaser.Math.Distance.Between(px, py, node.x, node.y);
        if (d <= bestDist) {
          bestDist = d;
          best = { puzzle, node };
        }
      }
    }
    return best;
  },

  tryInteractNearest(scene, puzzles, px, py, signalStates, onToast) {
    const hit = this.findNearestInteractive(puzzles, px, py);
    if (!hit) return false;
    return this.interactGear(scene, hit.puzzle, hit.node, signalStates, onToast);
  },

  getHintForNearest(puzzles, px, py) {
    const hit = this.findNearestInteractive(puzzles, px, py);
    if (!hit) return null;
    const { node } = hit;
    return {
      x: node.x,
      y: node.y - node.radius - 16,
      label: node.control === "reverse" ? "REVERSE GEAR" : "ROTATE GEAR",
    };
  },

  _drawPuzzleOverlay(puzzle) {
    const gfx = puzzle.gfx;
    if (!gfx) return;
    gfx.clear();

    // 1. Draw gear connection axles
    const drawnPairs = new Set();
    puzzle.gears.forEach((g) => {
      g.connectedTo.forEach((otherId) => {
        const key = g.id < otherId ? `${g.id}:${otherId}` : `${otherId}:${g.id}`;
        if (drawnPairs.has(key)) return;
        drawnPairs.add(key);
        const other = puzzle.gearMap.get(otherId);
        if (!other) return;

        const connColor = puzzle.solved ? 0x6dffb8 : 0x8f7444;
        gfx.lineStyle(5, 0x1a1e33, 0.9);
        gfx.lineBetween(g.x, g.y, other.x, other.y);
        gfx.lineStyle(2.2, connColor, puzzle.solved ? 0.95 : 0.72);
        gfx.lineBetween(g.x, g.y, other.x, other.y);
      });
    });

    // 2. Draw interactive rings, target direction arcs, and alignment dials
    puzzle.gears.forEach((g) => {
      const matched = this._isGearMatched(g);

      // Interactive control ring
      if (g.interactive) {
        const col = g.control === "reverse" ? 0xf5c351 : 0x7ae9ff;
        gfx.lineStyle(2.2, puzzle.solved ? 0x6dffb8 : col, 0.8);
        gfx.strokeCircle(g.x, g.y, g.radius + 5);
      }

      // Target rotation direction arc (for output / direction-checked gears)
      if (g.targetDir !== null) {
        const arcColor = matched ? 0x6dffb8 : 0xff7b89;
        const r = g.radius + 9;
        const startA = -Math.PI * 0.75;
        const endA = Math.PI * 0.15;
        gfx.lineStyle(2.6, arcColor, 0.9);
        gfx.beginPath();
        gfx.arc(g.x, g.y, r, startA, endA, false);
        gfx.strokePath();

        // Arrowhead indicating CW (+1) or CCW (-1)
        const tipA = g.targetDir === 1 ? endA : startA;
        const tangentA = tipA + (g.targetDir === 1 ? Math.PI / 2 : -Math.PI / 2);
        const tx = g.x + Math.cos(tipA) * r;
        const ty = g.y + Math.sin(tipA) * r;
        gfx.fillStyle(arcColor, 1);
        gfx.fillTriangle(
          tx + Math.cos(tangentA) * 6,
          ty + Math.sin(tangentA) * 6,
          tx + Math.cos(tangentA + 2.4) * 5,
          ty + Math.sin(tangentA + 2.4) * 5,
          tx + Math.cos(tangentA - 2.4) * 5,
          ty + Math.sin(tangentA - 2.4) * 5
        );
      }

      // Alignment dial: outer target notch + rotating rune needle
      if (g.showAlignRing) {
        const rDial = g.radius + 6;
        if (g.targetStep !== null) {
          const targetRad = Phaser.Math.DegToRad(g.targetStep * 90 - 90);
          const nx = g.x + Math.cos(targetRad) * (rDial + 6);
          const ny = g.y + Math.sin(targetRad) * (rDial + 6);
          const notchColor = g.angleStep === g.targetStep ? 0x6dffb8 : 0xffe58f;
          gfx.fillStyle(notchColor, 1);
          gfx.fillCircle(nx, ny, 5);
          gfx.lineStyle(1.6, 0x101428, 1);
          gfx.strokeCircle(nx, ny, 5);
        }

        const ptrRad = Phaser.Math.DegToRad(g.visualDialAngle - 90);
        const px = g.x + Math.cos(ptrRad) * (g.radius - 3);
        const py = g.y + Math.sin(ptrRad) * (g.radius - 3);
        const ptrColor = g.targetStep !== null && g.angleStep === g.targetStep ? 0x6dffb8 : 0x7ae9ff;
        gfx.lineStyle(3.2, ptrColor, 0.95);
        gfx.lineBetween(g.x, g.y, px, py);
        gfx.fillStyle(ptrColor, 1);
        gfx.fillCircle(px, py, 3.5);
      }
    });
  },

  update(puzzles, dt) {
    (puzzles || []).forEach((puzzle) => {
      let needsRedraw = false;
      puzzle.gears.forEach((g) => {
        if (g.angularVel !== 0 && g.sprite) {
          g.sprite.rotation += g.angularVel * dt;
        }
        if (g._dialTween && g._dialTween.isPlaying()) {
          needsRedraw = true;
        }
      });
      if (needsRedraw) {
        this._drawPuzzleOverlay(puzzle);
      }
    });
  },
};
