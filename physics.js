/* ============================================================
   EMBER ASTROLABE — physics.js
   Constants, gravity vectors, collision & math utilities.
   ============================================================ */
(function (global) {
  "use strict";

  const WORLD_W = 1280;
  const WORLD_H = 720;
  const ARENA = { left: 48, right: 1232, top: 76, bottom: 672 };

  // Clockwise 90-degree gravity cycle: Down -> Left -> Up -> Right
  const GRAVITY_VECTORS = [
    { gx: 0, gy: 1, name: "DOWN", symbol: "▼", angle: 0, dialDeg: 0 },
    { gx: -1, gy: 0, name: "LEFT", symbol: "◄", angle: Math.PI / 2, dialDeg: 90 },
    { gx: 0, gy: -1, name: "UP", symbol: "▲", angle: Math.PI, dialDeg: 180 },
    { gx: 1, gy: 0, name: "RIGHT", symbol: "►", angle: -Math.PI / 2, dialDeg: 270 }
  ];

  const ACTIONS_PER_SHIFT = 5;

  const PHYS = {
    moveAccel: 2350,
    airAccel: 1850,
    maxSpeed: 315,
    groundFriction: 2200,
    airDrag: 210,
    gravity: 1180,
    maxFall: 760,
    jumpSpeed: 560,
    coyoteTime: 0.13,
    jumpBuffer: 0.13
  };

  function mod(n, m) {
    return ((n % m) + m) % m;
  }

  function clamp(v, min, max) {
    return v < min ? min : v > max ? max : v;
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function shortestAngleDiff(current, target) {
    let diff = target - current;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    return diff;
  }

  function dist(x1, y1, x2, y2) {
    return Math.hypot(x2 - x1, y2 - y1);
  }

  function rectOverlap(a, b) {
    return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  }

  function formatTime(seconds) {
    const s = Math.max(0, Math.ceil(seconds));
    const mm = String(Math.floor(s / 60)).padStart(2, "0");
    const ss = String(s % 60).padStart(2, "0");
    return `${mm}:${ss}`;
  }

  function lerpHex(c1, c2, t) {
    const p = clamp(t, 0, 1);
    const a = parseInt(c1.slice(1), 16);
    const b = parseInt(c2.slice(1), 16);
    const ar = (a >> 16) & 255, ag = (a >> 8) & 255, ab = a & 255;
    const br = (b >> 16) & 255, bg = (b >> 8) & 255, bb = b & 255;
    const r = Math.round(ar + (br - ar) * p);
    const g = Math.round(ag + (bg - ag) * p);
    const bl = Math.round(ab + (bb - ab) * p);
    return `rgb(${r},${g},${bl})`;
  }

  // Safe roundRect fallback for older browsers
  if (typeof CanvasRenderingContext2D !== "undefined" && !CanvasRenderingContext2D.prototype.roundRect) {
    CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h, r) {
      const rad = Math.min(typeof r === "number" ? r : 0, w / 2, h / 2);
      this.beginPath();
      this.moveTo(x + rad, y);
      this.arcTo(x + w, y, x + w, y + h, rad);
      this.arcTo(x + w, y + h, x, y + h, rad);
      this.arcTo(x, y + h, x, y, rad);
      this.arcTo(x, y, x + w, y, rad);
      this.closePath();
      return this;
    };
  }

  // Update moving platforms and compute per-frame delta for player carry
  function updateMovingPlatforms(platforms, worldTime) {
    for (let i = 0; i < platforms.length; i++) {
      const plat = platforms[i];
      if (!plat.move) continue;
      const prevX = plat.x;
      const prevY = plat.y;
      const phase = worldTime * plat.move.speed + (plat.move.phase || 0);
      const offset = Math.sin(phase) * plat.move.range;
      if (plat.move.axis === "x") {
        plat.x = plat.baseX + offset;
      } else {
        plat.y = plat.baseY + offset;
      }
      plat.dx = plat.x - prevX;
      plat.dy = plat.y - prevY;
    }
  }

  // Resolve entity movement against static + moving platforms under active gravity
  function moveAndCollide(entity, platforms, gravityDir, dt) {
    const g = GRAVITY_VECTORS[gravityDir];
    let hitFloor = false;

    // 1. Apply moving platform carry if standing on one last frame
    if (entity.ridingPlatform && entity.ridingPlatform.move) {
      entity.x += entity.ridingPlatform.dx || 0;
      entity.y += entity.ridingPlatform.dy || 0;
    }
    entity.ridingPlatform = null;

    // 2. Move X & resolve collisions
    entity.x += entity.vx * dt;
    for (let i = 0; i < platforms.length; i++) {
      const plat = platforms[i];
      if (rectOverlap(entity, plat)) {
        if (entity.vx > 0) {
          entity.x = plat.x - entity.w;
          if (gravityDir === 3) {
            hitFloor = true;
            entity.ridingPlatform = plat;
          }
        } else if (entity.vx < 0) {
          entity.x = plat.x + plat.w;
          if (gravityDir === 1) {
            hitFloor = true;
            entity.ridingPlatform = plat;
          }
        }
        entity.vx = 0;
      }
    }

    // 3. Move Y & resolve collisions
    entity.y += entity.vy * dt;
    for (let i = 0; i < platforms.length; i++) {
      const plat = platforms[i];
      if (rectOverlap(entity, plat)) {
        if (entity.vy > 0) {
          entity.y = plat.y - entity.h;
          if (gravityDir === 0) {
            hitFloor = true;
            entity.ridingPlatform = plat;
          }
        } else if (entity.vy < 0) {
          entity.y = plat.y + plat.h;
          if (gravityDir === 2) {
            hitFloor = true;
            entity.ridingPlatform = plat;
          }
        }
        entity.vy = 0;
      }
    }

    // 4. Safety clamp inside chamber walls
    entity.x = clamp(entity.x, ARENA.left, ARENA.right - entity.w);
    entity.y = clamp(entity.y, ARENA.top, ARENA.bottom - entity.h);

    // 5. Probe along gravity vector so standing still on a platform keeps grounded=true
    if (!hitFloor) {
      const probe = {
        x: entity.x + g.gx * 3.5,
        y: entity.y + g.gy * 3.5,
        w: entity.w,
        h: entity.h
      };
      for (let i = 0; i < platforms.length; i++) {
        const plat = platforms[i];
        if (rectOverlap(probe, plat)) {
          hitFloor = true;
          entity.ridingPlatform = plat;
          break;
        }
      }
    }

    return hitFloor;
  }

  global.EA_PHYSICS = {
    WORLD_W,
    WORLD_H,
    ARENA,
    GRAVITY_VECTORS,
    ACTIONS_PER_SHIFT,
    PHYS,
    mod,
    clamp,
    lerp,
    shortestAngleDiff,
    dist,
    rectOverlap,
    formatTime,
    lerpHex,
    updateMovingPlatforms,
    moveAndCollide
  };
})(window);
