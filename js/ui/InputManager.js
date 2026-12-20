/**
 * Unified Keyboard & Multi-Touch Input Manager for Eclipse Archimedes.
 * Supports true multitouch hold & tap pointer tracking, thumb-sliding between left/right,
 * anti-scroll touch guards, haptic tap feedback, and reliable pointer release cleanup.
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

const HOLD_BUTTON_IDS = Object.freeze({
  left: "touch-left",
  right: "touch-right",
  jump: "touch-jump",
});

function triggerHaptic(ms = 8) {
  try {
    const activated =
      typeof navigator !== "undefined" &&
      navigator.userActivation &&
      navigator.userActivation.hasBeenActive;
    if (activated && typeof navigator.vibrate === "function") {
      navigator.vibrate(ms);
    }
  } catch (_) {
    // Ignore unsupported or restricted vibration environments
  }
}

class InputController {
  constructor() {
    this.holdPointerMap = new Map(); // pointerId -> "left" | "right" | "jump"
    this.tapPointerMap = new Map(); // pointerId -> HTMLElement
    this.touchBound = false;
  }

  _syncHoldState() {
    const active = { left: false, right: false, jump: false };
    for (const val of this.holdPointerMap.values()) {
      if (val in active) active[val] = true;
    }

    Object.keys(active).forEach((prop) => {
      GameInput[prop] = active[prop];
      const el = document.getElementById(HOLD_BUTTON_IDS[prop]);
      if (el) el.classList.toggle("pressed", active[prop]);
    });
  }

  _syncTapElementPressed(el) {
    if (!el) return;
    let stillHeld = false;
    for (const target of this.tapPointerMap.values()) {
      if (target === el) {
        stillHeld = true;
        break;
      }
    }
    el.classList.toggle("pressed", stillHeld);
  }

  bindTouchControls({ onAudioUnlock, onAction, onGravity, onTime, onModeToggle, onEclipse }) {
    if (this.touchBound) return;
    this.touchBound = true;

    const controlsRoot = document.getElementById("touch-controls");
    if (controlsRoot) {
      const blockScroll = (e) => {
        if (e.cancelable) e.preventDefault();
      };
      controlsRoot.addEventListener("touchstart", blockScroll, { passive: false });
      controlsRoot.addEventListener("touchmove", blockScroll, { passive: false });
    }

    const bindHold = (btnId, prop) => {
      const btn = document.getElementById(btnId);
      if (!btn) return;

      const release = (e) => {
        if (this.holdPointerMap.has(e.pointerId)) {
          this.holdPointerMap.delete(e.pointerId);
          this._syncHoldState();
        }
      };

      btn.addEventListener("pointerdown", (e) => {
        if (e.cancelable) e.preventDefault();
        if (onAudioUnlock) onAudioUnlock();
        triggerHaptic(8);
        try {
          btn.setPointerCapture(e.pointerId);
        } catch (_) {
          // Ignore environments where pointer capture is unavailable
        }
        this.holdPointerMap.set(e.pointerId, prop);
        this._syncHoldState();
      });

      // Allow smooth thumb sliding directly between left & right movement pads
      if (prop === "left" || prop === "right") {
        btn.addEventListener("pointermove", (e) => {
          if (!this.holdPointerMap.has(e.pointerId)) return;
          const under = document.elementFromPoint(e.clientX, e.clientY);
          const hitBtn = under && under.closest ? under.closest(".move-btn") : null;
          const nextProp = hitBtn && MOVE_BUTTON_IDS[hitBtn.id];
          if (nextProp && this.holdPointerMap.get(e.pointerId) !== nextProp) {
            this.holdPointerMap.set(e.pointerId, nextProp);
            triggerHaptic(6);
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

      const release = (e) => {
        if (this.tapPointerMap.has(e.pointerId)) {
          const target = this.tapPointerMap.get(e.pointerId);
          this.tapPointerMap.delete(e.pointerId);
          this._syncTapElementPressed(target);
        }
      };

      btn.addEventListener("pointerdown", (e) => {
        if (e.cancelable) e.preventDefault();
        if (onAudioUnlock) onAudioUnlock();
        triggerHaptic(10);
        try {
          btn.setPointerCapture(e.pointerId);
        } catch (_) {
          // Ignore environments where pointer capture is unavailable
        }
        this.tapPointerMap.set(e.pointerId, btn);
        this._syncTapElementPressed(btn);
        if (handler) handler();
      });

      btn.addEventListener("pointerup", release);
      btn.addEventListener("pointercancel", release);
      btn.addEventListener("lostpointercapture", release);
    };

    bindHold("touch-left", "left");
    bindHold("touch-right", "right");
    bindHold("touch-jump", "jump");

    bindTap("touch-action", onAction);
    bindTap("touch-gravity", onGravity);
    bindTap("touch-time", onTime);
    bindTap("touch-mode", onModeToggle);
    bindTap("touch-eclipse", onEclipse);

    document.addEventListener("contextmenu", (e) => e.preventDefault());
    window.addEventListener("blur", () => this.clearInputs());
    window.addEventListener("pointercancel", (e) => {
      if (this.holdPointerMap.delete(e.pointerId)) this._syncHoldState();
      if (this.tapPointerMap.has(e.pointerId)) {
        const el = this.tapPointerMap.get(e.pointerId);
        this.tapPointerMap.delete(e.pointerId);
        this._syncTapElementPressed(el);
      }
    });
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
      down: Phaser.Input.Keyboard.KeyCodes.DOWN,
      a: Phaser.Input.Keyboard.KeyCodes.A,
      d: Phaser.Input.Keyboard.KeyCodes.D,
      w: Phaser.Input.Keyboard.KeyCodes.W,
      s: Phaser.Input.Keyboard.KeyCodes.S,
      space: Phaser.Input.Keyboard.KeyCodes.SPACE,
    });

    scene.input.keyboard.on("keydown-Q", handlers.onModeToggle);
    scene.input.keyboard.on("keydown-SHIFT", handlers.onModeToggle);
    scene.input.keyboard.on("keydown-X", handlers.onEclipse);
    scene.input.keyboard.on("keydown-C", handlers.onEclipse);
    scene.input.keyboard.on("keydown-E", handlers.onAction);
    scene.input.keyboard.on("keydown-F", handlers.onAction);
    if (handlers.onGravity) scene.input.keyboard.on("keydown-G", handlers.onGravity);
    if (handlers.onTime) scene.input.keyboard.on("keydown-T", handlers.onTime);
    scene.input.keyboard.on("keydown-P", handlers.onPause);
    scene.input.keyboard.on("keydown-ESC", handlers.onPause);
    scene.input.keyboard.on("keydown-R", handlers.onRestart);

    return () => ({
      left: GameInput.left || keys.left.isDown || keys.a.isDown,
      right: GameInput.right || keys.right.isDown || keys.d.isDown,
      jump: GameInput.jump || keys.up.isDown || keys.w.isDown || keys.space.isDown,
      down: keys.down.isDown || keys.s.isDown,
    });
  }

  clearInputs() {
    this.holdPointerMap.clear();
    this.tapPointerMap.clear();
    GameInput.left = false;
    GameInput.right = false;
    GameInput.jump = false;
    document.querySelectorAll(".touch-btn").forEach((b) => b.classList.remove("pressed"));
  }
}

export const InputManager = new InputController();
