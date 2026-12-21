/* ============================================================
   EMBER ASTROLABE — controls.js
   Unified Desktop keyboard, Mouse/Touch astrolabe dragging,
   Arrow-key astrolabe navigation & Mobile on-screen buttons.
   ============================================================ */
(function (global) {
  "use strict";

  const { WORLD_W, WORLD_H, PHYS } = global.EA_PHYSICS;

  class InputController {
    constructor(game) {
      this.game = game;
      this.keys = {};
      this.touchKeys = {};
      this.astrolabeFocus = false;
      this.pointerDown = false;
      this.dragRing = -1;
      this.dragPrevAngle = 0;
      this.dragAccum = 0;
      this.didDragStep = false;
    }

    clearKeys() {
      this.keys = {};
      this.touchKeys = {};
      this.pointerDown = false;
      this.dragRing = -1;
    }

    bind() {
      // Unlock Web Audio on first user interaction
      const unlockOnce = () => {
        this.game.audio.unlock();
        window.removeEventListener("pointerdown", unlockOnce);
        window.removeEventListener("keydown", unlockOnce);
      };
      window.addEventListener("pointerdown", unlockOnce, { passive: true });
      window.addEventListener("keydown", unlockOnce, { passive: true });

      window.addEventListener("keydown", (e) => this.handleKeyDown(e));
      window.addEventListener("keyup", (e) => this.handleKeyUp(e));
      window.addEventListener("blur", () => this.clearKeys());

      // Direct canvas mouse & touch interaction for astrolabe rings, nodes & core
      const canvas = this.game.canvas;
      canvas.addEventListener("pointerdown", (e) => this.handleCanvasDown(e));
      canvas.addEventListener("pointermove", (e) => this.handleCanvasMove(e));
      window.addEventListener("pointerup", () => this.handleCanvasUp());
      canvas.addEventListener("pointercancel", () => this.handleCanvasUp());

      // Mobile on-screen touch buttons
      this.bindTouchHold("touch-left", "TouchLeft");
      this.bindTouchHold("touch-right", "TouchRight");
      this.bindTouchHold("touch-up", "TouchUp");
      this.bindTouchHold("touch-down", "TouchDown");

      this.bindTouchTap("touch-jump", () => {
        this.game.jumpBufferTimer = PHYS.jumpBuffer;
      });
      this.bindTouchTap("touch-e", () => this.game.tryInteract());
      this.bindTouchTap("touch-q", () => this.game.tryRotateRing(-1, true));
      this.bindTouchTap("touch-r", () => this.game.tryRotateRing(1, true));
    }

    toWorldCoords(clientX, clientY) {
      const rect = this.game.canvas.getBoundingClientRect();
      return {
        x: ((clientX - rect.left) / rect.width) * WORLD_W,
        y: ((clientY - rect.top) / rect.height) * WORLD_H
      };
    }

    handleCanvasDown(e) {
      if (this.game.state !== "playing") return;
      this.game.audio.unlock();
      const pt = this.toWorldCoords(e.clientX, e.clientY);
      const lvl = this.game.levelData;

      // 1. Clicking glowing Ignition Core triggers triangulation / feedback
      if (this.game.astrolabe.hitTestCore(pt.x, pt.y, lvl)) {
        this.game.tryInteractCore();
        return;
      }

      // 2. Clicking a Brass Node selects that ring
      const nodeIdx = this.game.astrolabe.hitTestNode(pt.x, pt.y, lvl);
      if (nodeIdx >= 0) {
        const node = lvl.nodes[nodeIdx];
        this.game.selectRing(node.ringIndex, node.x, node.y);
        return;
      }

      // 3. Clicking/dragging an Astrolabe Ring rotates it directly
      const ringIdx = this.game.astrolabe.hitTestRing(pt.x, pt.y, lvl);
      if (ringIdx >= 0) {
        this.game.selectedRing = ringIdx;
        this.astrolabeFocus = true;
        this.pointerDown = true;
        this.dragRing = ringIdx;
        this.dragPrevAngle = Math.atan2(pt.y - lvl.astrolabe.y, pt.x - lvl.astrolabe.x);
        this.dragAccum = 0;
        this.didDragStep = false;
        this.game.updateHUD();
        this.game.canvas.style.cursor = "grabbing";
      }
    }

    handleCanvasMove(e) {
      if (this.game.state !== "playing") {
        this.game.canvas.style.cursor = "default";
        return;
      }
      const pt = this.toWorldCoords(e.clientX, e.clientY);
      const lvl = this.game.levelData;

      if (this.pointerDown && this.dragRing >= 0) {
        const angle = Math.atan2(pt.y - lvl.astrolabe.y, pt.x - lvl.astrolabe.x);
        let delta = angle - this.dragPrevAngle;
        while (delta > Math.PI) delta -= Math.PI * 2;
        while (delta < -Math.PI) delta += Math.PI * 2;
        this.dragPrevAngle = angle;
        this.dragAccum += delta;

        const stepThreshold = Math.PI / 4; // 45-degree step per click
        if (this.dragAccum >= stepThreshold) {
          this.dragAccum -= stepThreshold;
          this.didDragStep = true;
          this.game.selectedRing = this.dragRing;
          this.game.tryRotateRing(1, true);
        } else if (this.dragAccum <= -stepThreshold) {
          this.dragAccum += stepThreshold;
          this.didDragStep = true;
          this.game.selectedRing = this.dragRing;
          this.game.tryRotateRing(-1, true);
        }
        return;
      }

      // Hover cursor hint for clickable astrolabe elements
      const hovered = this.game.astrolabe.hitTestRing(pt.x, pt.y, lvl);
      this.game.astrolabe.hoveredRing = hovered;
      const onNode = this.game.astrolabe.hitTestNode(pt.x, pt.y, lvl) >= 0;
      const onCore = this.game.astrolabe.hitTestCore(pt.x, pt.y, lvl);
      this.game.canvas.style.cursor = hovered >= 0 ? "grab" : onNode || onCore ? "pointer" : "default";
    }

    handleCanvasUp() {
      if (this.pointerDown && this.dragRing >= 0 && !this.didDragStep) {
        // Simple tap/click on a ring rotates it 1 step clockwise
        this.game.selectedRing = this.dragRing;
        this.game.tryRotateRing(1, true);
      }
      this.pointerDown = false;
      this.dragRing = -1;
      this.dragAccum = 0;
      this.didDragStep = false;
      if (this.game.canvas) this.game.canvas.style.cursor = "default";
    }

    bindTouchHold(id, keyCode) {
      const el = document.getElementById(id);
      if (!el) return;
      const down = (e) => {
        e.preventDefault();
        this.game.audio.unlock();
        this.touchKeys[keyCode] = true;
        el.classList.add("pressed");
      };
      const up = (e) => {
        if (e) e.preventDefault();
        this.touchKeys[keyCode] = false;
        el.classList.remove("pressed");
      };
      el.addEventListener("touchstart", down, { passive: false });
      el.addEventListener("touchend", up, { passive: false });
      el.addEventListener("touchcancel", up, { passive: false });
      el.addEventListener("mousedown", down);
      window.addEventListener("mouseup", () => {
        this.touchKeys[keyCode] = false;
        el.classList.remove("pressed");
      });
    }

    bindTouchTap(id, fn) {
      const el = document.getElementById(id);
      if (!el) return;
      const fire = (e) => {
        e.preventDefault();
        this.game.audio.unlock();
        el.classList.add("pressed");
        if (this.game.state === "playing") fn();
        setTimeout(() => el.classList.remove("pressed"), 120);
      };
      el.addEventListener("touchstart", fire, { passive: false });
      el.addEventListener("mousedown", fire);
    }

    handleKeyDown(e) {
      const code = e.code;
      const preventCodes = ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"];
      if (preventCodes.includes(code)) e.preventDefault();

      if (code === "Escape") {
        if (this.game.state === "playing" || this.game.state === "paused") {
          this.game.togglePause();
        } else if (["levels", "howto", "settings"].includes(this.game.state)) {
          this.game.setScreen("menu");
        }
        return;
      }

      if (this.game.state !== "playing") return;

      const wasDown = !!this.keys[code];
      this.keys[code] = true;

      if (!wasDown) {
        // W or Space always jumps
        if (code === "Space" || code === "KeyW") {
          this.game.jumpBufferTimer = PHYS.jumpBuffer;
        } else if (code === "KeyE") {
          this.game.tryInteract();
        } else if (code === "KeyQ") {
          this.game.tryRotateRing(-1, true);
        } else if (code === "KeyR") {
          this.game.tryRotateRing(1, true);
        } else if (code === "ArrowLeft") {
          if (this.isAstrolabeEngaged()) {
            this.game.tryRotateRing(-1, true);
          }
        } else if (code === "ArrowRight") {
          if (this.isAstrolabeEngaged()) {
            this.game.tryRotateRing(1, true);
          }
        } else if (code === "ArrowUp") {
          if (this.isAstrolabeEngaged()) {
            this.game.cycleSelectedRing(-1);
          } else {
            this.game.jumpBufferTimer = PHYS.jumpBuffer;
          }
        } else if (code === "ArrowDown") {
          if (this.isAstrolabeEngaged()) {
            this.game.cycleSelectedRing(1);
          }
        }
      }
    }

    handleKeyUp(e) {
      this.keys[e.code] = false;
    }

    isAstrolabeEngaged() {
      return this.astrolabeFocus || this.game.getNearbyContext() !== null;
    }

    isPressed(...codes) {
      return codes.some((c) => this.keys[c] || this.touchKeys[c]);
    }

    getMoveInput() {
      const engaged = this.isAstrolabeEngaged();
      return {
        left: this.isPressed("KeyA", "TouchLeft") || (!engaged && this.isPressed("ArrowLeft")),
        right: this.isPressed("KeyD", "TouchRight") || (!engaged && this.isPressed("ArrowRight")),
        wallUp: this.isPressed("KeyA", "TouchUp") || (!engaged && this.isPressed("ArrowUp")),
        wallDown: this.isPressed("KeyD", "KeyS", "TouchDown") || (!engaged && this.isPressed("ArrowDown"))
      };
    }
  }

  global.EA_CONTROLS = InputController;
})(window);
