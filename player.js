/* ============================================================
   EMBER ASTROLABE — player.js
   Apprentice astronomer physics, animations, scarf & pixel sprite.
   ============================================================ */
(function (global) {
  "use strict";

  const { GRAVITY_VECTORS, PHYS, clamp, lerp, shortestAngleDiff, moveAndCollide } = global.EA_PHYSICS;

  class Player {
    constructor() {
      this.x = 340;
      this.y = 616;
      this.w = 32;
      this.h = 40;
      this.vx = 0;
      this.vy = 0;
      this.grounded = false;
      this.ridingPlatform = null;
      this.coyote = 0;
      this.facing = 1;
      this.hp = 3;
      this.maxHp = 3;
      this.invuln = 0;
      this.animTime = 0;
      this.stepTimer = 0;
      this.visualAngle = 0;
      this.squashX = 1;
      this.squashY = 1;
      this.moving = false;
      this.cape = [];
    }

    reset(spawn) {
      this.x = spawn.x - this.w / 2;
      this.y = spawn.y - this.h / 2;
      this.vx = 0;
      this.vy = 0;
      this.grounded = false;
      this.ridingPlatform = null;
      this.coyote = 0;
      this.facing = 1;
      this.hp = this.maxHp;
      this.invuln = 0;
      this.animTime = 0;
      this.stepTimer = 0;
      this.visualAngle = 0;
      this.squashX = 1;
      this.squashY = 1;
      this.moving = false;
      this.cape = Array.from({ length: 7 }, () => ({
        x: this.x + this.w / 2,
        y: this.y + 14
      }));
    }

    getCenter() {
      return { x: this.x + this.w / 2, y: this.y + this.h / 2 };
    }

    update(dt, input, game) {
      const g = GRAVITY_VECTORS[game.gravityDir];
      if (this.invuln > 0) this.invuln = Math.max(0, this.invuln - dt);

      const accel = this.grounded ? PHYS.moveAccel : PHYS.airAccel;
      let moveInput = 0;

      if (game.gravityDir === 0 || game.gravityDir === 2) {
        // Vertical gravity (DOWN / UP): move along X axis
        const left = input.left;
        const right = input.right;
        moveInput = (right ? 1 : 0) - (left ? 1 : 0);

        if (moveInput !== 0) {
          this.vx += moveInput * accel * dt;
          this.vx = clamp(this.vx, -PHYS.maxSpeed, PHYS.maxSpeed);
          this.facing = moveInput;
        } else {
          const decel = this.grounded ? PHYS.groundFriction : PHYS.airDrag;
          if (Math.abs(this.vx) <= decel * dt) this.vx = 0;
          else this.vx -= Math.sign(this.vx) * decel * dt;
        }
        this.vy += g.gy * PHYS.gravity * dt;
        this.vy = clamp(this.vy, -PHYS.maxFall, PHYS.maxFall);
      } else {
        // Horizontal gravity (LEFT / RIGHT): move along Y axis
        // A / Up moves toward ceiling; D / Down moves toward floor
        const up = input.wallUp;
        const down = input.wallDown;
        moveInput = (down ? 1 : 0) - (up ? 1 : 0);

        if (moveInput !== 0) {
          this.vy += moveInput * accel * dt;
          this.vy = clamp(this.vy, -PHYS.maxSpeed, PHYS.maxSpeed);
          this.facing = moveInput;
        } else {
          const decel = this.grounded ? PHYS.groundFriction : PHYS.airDrag;
          if (Math.abs(this.vy) <= decel * dt) this.vy = 0;
          else this.vy -= Math.sign(this.vy) * decel * dt;
        }
        this.vx += g.gx * PHYS.gravity * dt;
        this.vx = clamp(this.vx, -PHYS.maxFall, PHYS.maxFall);
      }

      this.moving = moveInput !== 0;

      // Coyote time & jump execution
      if (this.grounded) this.coyote = PHYS.coyoteTime;
      else this.coyote = Math.max(0, this.coyote - dt);

      if (game.jumpBufferTimer > 0 && this.coyote > 0) {
        game.jumpBufferTimer = 0;
        this.coyote = 0;
        this.grounded = false;
        this.ridingPlatform = null;
        if (g.gy !== 0) this.vy = -g.gy * PHYS.jumpSpeed;
        if (g.gx !== 0) this.vx = -g.gx * PHYS.jumpSpeed;
        this.squashX = 0.78;
        this.squashY = 1.26;
        game.audio.playJump();
        const pc = this.getCenter();
        game.spawnBurst(pc.x, pc.y + g.gy * 12, 8, "#ffd480", 110);
        game.registerAction("JUMP");
      }

      const wasGrounded = this.grounded;
      this.grounded = moveAndCollide(this, game.levelData.platforms, game.gravityDir, dt);

      if (this.grounded && !wasGrounded) {
        this.squashX = 1.25;
        this.squashY = 0.76;
        game.audio.playLand();
        const pc = this.getCenter();
        game.spawnBurst(pc.x + g.gx * 16, pc.y + g.gy * 18, 6, "#c9a882", 75);
      }

      // Walking footsteps sound effect
      if (this.grounded && this.moving) {
        this.stepTimer -= dt;
        if (this.stepTimer <= 0) {
          game.audio.playStep();
          this.stepTimer = 0.24;
        }
        this.animTime += dt * 10;
      } else {
        this.stepTimer = 0.08;
        this.animTime += dt * 2.2;
      }

      // Squash & stretch recovery
      this.squashX = lerp(this.squashX, 1, clamp(dt * 12, 0, 1));
      this.squashY = lerp(this.squashY, 1, clamp(dt * 12, 0, 1));

      // Shortest-angle smooth visual rotation to match gravity
      const diff = shortestAngleDiff(this.visualAngle, g.angle);
      this.visualAngle += diff * clamp(dt * 11, 0, 1);

      // Trailing amber scarf physics
      const pc = this.getCenter();
      if (this.cape.length > 0) {
        this.cape[0].x = pc.x - g.gx * 4;
        this.cape[0].y = pc.y - g.gy * 4;
        for (let i = 1; i < this.cape.length; i++) {
          const prev = this.cape[i - 1];
          const cur = this.cape[i];
          cur.x += (prev.x - cur.x) * clamp(dt * 15, 0, 1) + g.gx * 12 * dt;
          cur.y += (prev.y - cur.y) * clamp(dt * 15, 0, 1) + g.gy * 12 * dt;
        }
      }
    }

    draw(ctx, sprites, worldTime) {
      const pc = this.getCenter();

      // Blink while invulnerable
      if (this.invuln > 0 && Math.floor(worldTime * 18) % 2 === 0) {
        ctx.save();
        ctx.globalAlpha = 0.42;
      } else {
        ctx.save();
      }

      // Trailing pixel scarf segments
      for (let i = this.cape.length - 1; i >= 1; i--) {
        const s = this.cape[i];
        const sz = Math.max(3, 8 - i * 0.8);
        ctx.fillStyle = i < 3 ? "#ff8828" : i < 5 ? "#d95614" : "#8f2c0b";
        ctx.fillRect(Math.round(s.x - sz / 2), Math.round(s.y - sz / 2), Math.round(sz), Math.round(sz));
      }

      // Soft warm lantern aura around the apprentice
      const halo = ctx.createRadialGradient(pc.x, pc.y, 4, pc.x, pc.y, 56);
      halo.addColorStop(0, "rgba(255, 224, 140, 0.36)");
      halo.addColorStop(0.5, "rgba(255, 136, 40, 0.14)");
      halo.addColorStop(1, "rgba(255, 120, 30, 0)");
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(pc.x, pc.y, 56, 0, Math.PI * 2);
      ctx.fill();

      // Draw pixel-art sprite rotated to active gravity
      ctx.translate(Math.round(pc.x), Math.round(pc.y));
      ctx.rotate(this.visualAngle);
      ctx.scale(this.facing * this.squashX, this.squashY);

      ctx.imageSmoothingEnabled = false;
      let frame;
      if (!this.grounded) {
        frame = sprites.apprentice.jump;
      } else if (this.moving) {
        frame = sprites.apprentice.run[Math.floor(this.animTime) % 2];
      } else {
        const bob = Math.sin(worldTime * 3.5) > 0.65 ? 1 : 0;
        ctx.translate(0, bob);
        frame = sprites.apprentice.idle[0];
      }

      ctx.drawImage(frame, -18, -22, 36, 44);
      ctx.restore();
    }
  }

  global.EA_PLAYER = Player;
})(window);
