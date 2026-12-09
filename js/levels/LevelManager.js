/**
 * Level lookup and schema validation manager.
 */
import { GameError, reportError } from "../utils/errors.js";
import { LEVELS } from "./levelsData.js";

function validateLevel(level) {
  if (!level || typeof level !== "object") {
    throw new GameError("Level entry is missing or not an object.", {
      code: "LEVEL_INVALID",
      context: "LevelManager.validateLevel",
    });
  }
  const required = ["id", "name", "width", "height", "spawn", "portal"];
  for (const field of required) {
    if (level[field] === undefined || level[field] === null) {
      throw new GameError(`Level ${level.id || "?"} is missing required field "${field}".`, {
        code: "LEVEL_SCHEMA_ERROR",
        context: "LevelManager.validateLevel",
      });
    }
  }
  if (typeof level.spawn.x !== "number" || typeof level.spawn.y !== "number") {
    throw new GameError(`Level ${level.id} has invalid spawn coordinates.`, {
      code: "LEVEL_SPAWN_INVALID",
      context: "LevelManager.validateLevel",
    });
  }
  if (typeof level.portal.x !== "number" || typeof level.portal.y !== "number") {
    throw new GameError(`Level ${level.id} has invalid portal coordinates.`, {
      code: "LEVEL_PORTAL_INVALID",
      context: "LevelManager.validateLevel",
    });
  }
  return level;
}

export const LevelManager = {
  getAllLevels() {
    return LEVELS;
  },

  getLevel(levelId) {
    const requestedId = Number(levelId) || 1;
    const found = LEVELS.find((l) => l.id === requestedId);
    if (!found) {
      const err = new GameError(`Level ID ${requestedId} not found; falling back to Level 1.`, {
        code: "LEVEL_NOT_FOUND",
        context: "LevelManager.getLevel",
      });
      reportError("LevelManager", err, `Chamber ${requestedId} unavailable; loading Chamber 1.`);
      return validateLevel(LEVELS[0]);
    }
    return validateLevel(found);
  },
};
