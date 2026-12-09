/**
 * Unified Keyboard & Multi-Touch Input Manager for Eclipse Archimedes.
 * Supports multi-touch hold buttons, smooth thumb-sliding between left/right pads, and focus-loss reset.
 */

export const GameInput = {
  left: false,
  right: false,
  jump: false,
};

const MOVE_BUTTON_IDS = Object.freeze({
  "touch-left": "left",
  "touch-right": "right",
});

class InputController {
  constructor() {
    this.pointerMap = new Map(); // pointerId -> action
    this.touchBound = false;
  }

  _syncHoldState() {
    const counts = { left: false, right: false, jump: false };
    for (const val of this.pointerMap.values()) {
      if (val in counts) counts[val] = true;
    }

    Object.keys(counts).forEach((prop) => {
      GameInput[prop] = counts[prop];
    });

    const btnMap = {
      left: document.getElementById("touch-left"),
      right: document.getElementById("touch-right"),
      jump: document.getElementById("touch-jump"),
    };
    Object.entries(btnMap).forEach(([prop, el]) => {
      if (el) el.classList.toggle("pressed", counts[prop]);
    });
  }

  bindTouchControls({ onAudioUnlock, onInteract, onModeToggle, onEclipse }) {
    if (this.touchBound) return;
    this.touchBound = true;

    const bindHold = (btnId, prop) => {
      const btn = document.getElementById(btnId);
      if (!btn) return;

      const release = (e) => {
        if (this.pointerMap.has(e.pointerId)) {
          this.pointerMap.delete(e.pointerId);
        }
        this._syncHoldState();
      };

      btn.addEventListener("pointerdown", (e) => {
        e.preventDefault();
        if (onAudioUnlock) onAudioUnlock();
        try {
          btn.setPointerCapture(e.pointerId);
        } catch (_) {
          // Ignore environments where pointer capture is unavailable
        }
        this.pointerMap.set(e.pointerId, prop);
        this._syncHoldState();
      });

      // Allow smooth thumb sliding directly between left & right movement pads
      if (prop === "left" || prop === "right") {
        btn.addEventListener("pointermove", (e) => {
          if (!this.pointerMap.has(e.pointerId)) return;
          const under = document.elementFromPoint(e.clientX, e.clientY);
          const hitBtn = under && under.closest ? under.closest(".move-btn") : null;
          const nextProp = hitBtn && MOVE_BUTTON_IDS[hitBtn.id];
          if (nextProp && this.pointerMap.get(e.pointerId) !== nextProp) {
            this.pointerMap.set(e.pointerId, nextProp);
            this._syncHoldState();
          }
        });
      }

      btn.addEventListener("pointerup", release);
      btn.addEventListener("pointercancel", release);
      btn.addEventListener("lostpointercapture", release);
    };

    const bindTap = (btnId, handler) => {
      const btn = document.getElementById(btnId);
      if (!btn) return;
      btn.addEventListener("pointerdown", (e) => {
        e.preventDefault();
        if (onAudioUnlock) onAudioUnlock();
        btn.classList.add("pressed");
        if (handler) handler();
      });
      const clear = () => btn.classList.remove("pressed");
      btn.addEventListener("pointerup", clear);
      btn.addEventListener("pointercancel", clear);
      btn.addEventListener("pointerleave", clear);
    };

    bindHold("touch-left", "left");
    bindHold("touch-right", "right");
    bindHold("touch-jump", "jump");

    bindTap("touch-interact", onInteract);
    bindTap("touch-mode", onModeToggle);
    bindTap("touch-eclipse", onEclipse);

    document.addEventListener("contextmenu", (e) => e.preventDefault());
    window.addEventListener("blur", () => this.clearInputs());
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) this.clearInputs();
    });
  }

  bindSceneKeyboard(scene, handlers) {
    if (!scene.input || !scene.input.keyboard) {
      return () => ({ left: GameInput.left, right: GameInput.right, jump: GameInput.jump });
    }

    const keys = scene.input.keyboard.addKeys({
      left: Phaser.Input.Keyboard.KeyCodes.LEFT,
      right: Phaser.Input.Keyboard.KeyCodes.RIGHT,
      up: Phaser.Input.Keyboard.KeyCodes.UP,
      a: Phaser.Input.Keyboard.KeyCodes.A,
      d: Phaser.Input.Keyboard.KeyCodes.D,
      w: Phaser.Input.Keyboard.KeyCodes.W,
      space: Phaser.Input.Keyboard.KeyCodes.SPACE,
    });

    scene.input.keyboard.on("keydown-Q", handlers.onModeToggle);
    scene.input.keyboard.on("keydown-SHIFT", handlers.onModeToggle);
    scene.input.keyboard.on("keydown-X", handlers.onEclipse);
    scene.input.keyboard.on("keydown-C", handlers.onEclipse);
    scene.input.keyboard.on("keydown-E", handlers.onInteract);
    scene.input.keyboard.on("keydown-F", handlers.onInteract);
    scene.input.keyboard.on("keydown-P", handlers.onPause);
    scene.input.keyboard.on("keydown-ESC", handlers.onPause);
    scene.input.keyboard.on("keydown-R", handlers.onRestart);

    return () => ({
      left: GameInput.left || keys.left.isDown || keys.a.isDown,
      right: GameInput.right || keys.right.isDown || keys.d.isDown,
      jump: GameInput.jump || keys.up.isDown || keys.w.isDown || keys.space.isDown,
    });
  }

  clearInputs() {
    this.pointerMap.clear();
    GameInput.left = false;
    GameInput.right = false;
    GameInput.jump = false;
    document.querySelectorAll(".touch-btn").forEach((b) => b.classList.remove("pressed"));
  }
}

export const InputManager = new InputController();
