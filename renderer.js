/* ============================================================
   EMBER ASTROLABE — renderer.js
   2D fantasy pixel-art Cinder-Hearth blacksmith renderer.
   ============================================================ */
(function (global) {
  "use strict";

  const { WORLD_W, WORLD_H, ARENA, GRAVITY_VECTORS, clamp, lerpHex } = global.EA_PHYSICS;

  class Renderer {
    constructor(sprites) {
      this.sprites = sprites;
      this.stonePattern = null;
      this.bgStars = this.createStars(90);
    }

    createStars(count) {
      const stars = [];
      for (let i = 0; i < count; i++) {
        stars.push({
          x: Math.round(Math.random() * WORLD_W),
          y: Math.round(24 + Math.random() * 255),
          size: Math.random() < 0.25 ? 4 : Math.random() < 0.6 ? 3 : 2,
          phase: Math.random() * Math.PI * 2,
          speed: 1.0 + Math.random() * 2.2,
          tint: Math.random() < 0.35 ? "#7dd3fc" : Math.random() < 0.65 ? "#ffe999" : "#fff7e2"
        });
      }
      return stars;
    }

    render(ctx, game) {
      if (!this.stonePattern) {
        this.stonePattern = ctx.createPattern(this.sprites.stoneTile, "repeat");
      }

      ctx.save();
      ctx.imageSmoothingEnabled = false;

      // Screen shake on gravity shift / impact
      if (game.shakeTime > 0 && !game.settings.reducedShake) {
        const sx = Math.round((Math.random() - 0.5) * game.shakeMag * 2);
        const sy = Math.round((Math.random() - 0.5) * game.shakeMag * 2);
        ctx.translate(sx, sy);
      }

      this.drawBackground(ctx, game);
      this.drawBellows(ctx, game);
      this.drawFurnaces(ctx, game);
      game.astrolabe.drawAstrolabe(ctx, game);
      this.drawDrafts(ctx, game);
      this.drawPlatforms(ctx, game);
      game.astrolabe.drawNodes(ctx, game);
      game.astrolabe.drawIgnitionCore(ctx, game);
      this.drawShards(ctx, game);
      this.drawSmoke(ctx, game);
      game.player.draw(ctx, this.sprites, game.worldTime);
      this.drawGuideArrow(ctx, game);
      this.drawParticles(ctx, game);
      this.drawGravityWaves(ctx, game);
      this.drawFloatTexts(ctx, game);
      this.drawAtmosphereVignette(ctx, game);

      ctx.restore();
    }

    drawBackground(ctx, game) {
      const dawn = clamp(1 - game.timeLeft / game.totalDuration, 0, 1);
      const t = game.worldTime;

      // Night-to-dawn workshop skylight backdrop
      const sky = ctx.createLinearGradient(0, 0, 0, WORLD_H);
      sky.addColorStop(0, lerpHex("#0b1026", "#3d2236", dawn * 0.78));
      sky.addColorStop(0.45, lerpHex("#19172e", "#944326", dawn * 0.68));
      sky.addColorStop(1, "#180d0b");
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, WORLD_W, WORLD_H);

      // Pixel-art twinkling stars
      for (let i = 0; i < this.bgStars.length; i++) {
        const s = this.bgStars[i];
        const tw = 0.4 + 0.6 * Math.sin(t * s.speed + s.phase);
        ctx.globalAlpha = tw * (1 - dawn * 0.48);
        ctx.fillStyle = s.tint;
        ctx.fillRect(s.x, s.y, s.size, s.size);
      }
      ctx.globalAlpha = 1;

      // Pixel crescent moon visible in upper skylight
      ctx.save();
      const mx = 1040, my = 136;
      ctx.fillStyle = "rgba(255, 224, 150, 0.16)";
      ctx.fillRect(mx - 34, my - 34, 68, 68);
      ctx.fillStyle = "#fff1c9";
      ctx.beginPath();
      ctx.arc(mx, my, 24, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = lerpHex("#10142a", "#5c2b35", dawn * 0.72);
      ctx.beginPath();
      ctx.arc(mx + 10, my - 6, 20, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Rear dark stone workshop arches & vertical masonry buttresses
      const pillars = [48, 260, 980, 1192];
      for (const px of pillars) {
        ctx.fillStyle = this.stonePattern || "#231715";
        ctx.fillRect(px, ARENA.top, 40, ARENA.bottom - ARENA.top);
        ctx.fillStyle = "rgba(255, 160, 60, 0.08)";
        ctx.fillRect(px, ARENA.top, 4, ARENA.bottom - ARENA.top);
        ctx.fillStyle = "rgba(0, 0, 0, 0.45)";
        ctx.fillRect(px + 34, ARENA.top, 6, ARENA.bottom - ARENA.top);
      }

      // Grand recessed stone arch ring framing the central astrolabe
      ctx.strokeStyle = "#2e1f1a";
      ctx.lineWidth = 28;
      ctx.beginPath();
      ctx.arc(WORLD_W / 2, 410, 320, Math.PI, 0);
      ctx.stroke();

      ctx.strokeStyle = "#4f3628";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(WORLD_W / 2, 410, 306, Math.PI, 0);
      ctx.stroke();

      // Hanging workshop forge chains
      const chainXs = [360, 520, 760, 920];
      for (let c = 0; c < chainXs.length; c++) {
        const cx = chainXs[c];
        const len = c === 1 || c === 2 ? 110 : 155;
        ctx.fillStyle = "#3a2d29";
        for (let y = ARENA.top; y < ARENA.top + len; y += 12) {
          ctx.fillRect(cx - 3, y, 6, 8);
          ctx.fillStyle = "#5c4840";
          ctx.fillRect(cx - 1, y + 1, 2, 4);
          ctx.fillStyle = "#3a2d29";
        }
      }

      // Subtle warm glow from lower furnace hearth along floor
      const floorGlow = ctx.createLinearGradient(0, ARENA.bottom - 160, 0, ARENA.bottom);
      floorGlow.addColorStop(0, "rgba(255, 110, 24, 0)");
      floorGlow.addColorStop(1, "rgba(255, 115, 28, 0.2)");
      ctx.fillStyle = floorGlow;
      ctx.fillRect(ARENA.left, ARENA.bottom - 160, ARENA.right - ARENA.left, 160);

      // Subtle blue gravity rail indicator on the active floor wall
      const gDir = game.gravityDir;
      ctx.save();
      ctx.fillStyle = "rgba(125, 211, 252, 0.28)";
      if (gDir === 0) ctx.fillRect(ARENA.left, ARENA.bottom - 4, ARENA.right - ARENA.left, 4);
      if (gDir === 2) ctx.fillRect(ARENA.left, ARENA.top, ARENA.right - ARENA.left, 4);
      if (gDir === 1) ctx.fillRect(ARENA.left, ARENA.top, 4, ARENA.bottom - ARENA.top);
      if (gDir === 3) ctx.fillRect(ARENA.right - 4, ARENA.top, 4, ARENA.bottom - ARENA.top);
      ctx.restore();
    }

    drawBellows(ctx, game) {
      const list = game.levelData.bellows || [];
      const t = game.worldTime;
      for (let i = 0; i < list.length; i++) {
        const b = list[i];
        const squeeze = 0.72 + 0.28 * Math.sin(t * 2.6 + i * 1.4);
        const h = Math.round(34 * squeeze);

        ctx.save();
        ctx.translate(b.x, b.y);
        // Wooden stand
        ctx.fillStyle = "#4d2b16";
        ctx.fillRect(-26, -12, 52, 12);
        // Accordion leather folds
        ctx.fillStyle = "#6e3819";
        ctx.fillRect(-28, -12 - h, 56, h);
        ctx.fillStyle = "#914d24";
        for (let y = 4; y < h - 2; y += 8) {
          ctx.fillRect(-26, -12 - y, 52, 3);
        }
        // Top plank & brass rivets
        ctx.fillStyle = "#3f2212";
        ctx.fillRect(-30, -18 - h, 60, 6);
        ctx.fillStyle = "#e0ab54";
        ctx.fillRect(-24, -16 - h, 4, 3);
        ctx.fillRect(20, -16 - h, 4, 3);
        // Nozzle toward furnace
        ctx.fillStyle = "#8c5c28";
        ctx.fillRect(b.dir < 0 ? -42 : 28, -22, 14, 8);
        ctx.restore();
      }
    }

    drawFurnaces(ctx, game) {
      const t = game.worldTime;
      for (const f of game.levelData.furnaces) {
        const s = f.scale || 1;
        const w = Math.round(88 * s);
        const h = Math.round(108 * s);
        const flicker = 0.85 + 0.15 * Math.sin(t * 14 + f.x);

        ctx.save();
        ctx.translate(f.x, f.y);

        // Warm radiant furnace light bloom
        const glow = ctx.createRadialGradient(0, -h * 0.35, 10, 0, -h * 0.35, 165 * s);
        glow.addColorStop(0, `rgba(255, 154, 46, ${0.42 * flicker})`);
        glow.addColorStop(0.5, `rgba(255, 92, 20, ${0.16 * flicker})`);
        glow.addColorStop(1, "rgba(255, 60, 10, 0)");
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(0, -h * 0.35, 165 * s, 0, Math.PI * 2);
        ctx.fill();

        // Chimney flue
        ctx.fillStyle = "#261816";
        ctx.fillRect(-w * 0.28, -h - 68, w * 0.56, 70);
        ctx.fillStyle = "#3a2520";
        ctx.fillRect(-w * 0.32, -h - 8, w * 0.64, 10);

        // Dark brick hearth body
        ctx.fillStyle = "#2a1b18";
        ctx.fillRect(-w / 2, -h, w, h);
        ctx.fillStyle = "#402a23";
        ctx.fillRect(-w / 2 + 4, -h + 4, w - 8, 8);
        ctx.fillRect(-w / 2, -h, 6, h);
        ctx.fillRect(w / 2 - 6, -h, 6, h);

        // Firebox arch
        const fw = Math.round(w * 0.58);
        const fh = Math.round(h * 0.48);
        ctx.fillStyle = "#120806";
        ctx.fillRect(-fw / 2, -fh, fw, fh);

        // Animated pixel fire tongues
        ctx.fillStyle = "#ff5514";
        ctx.fillRect(-fw / 2 + 4, -Math.round(fh * 0.65 * flicker), fw - 8, Math.round(fh * 0.65 * flicker));
        ctx.fillStyle = "#ff9922";
        const f2 = 0.8 + 0.2 * Math.sin(t * 19 + f.x);
        ctx.fillRect(-fw / 2 + 10, -Math.round(fh * 0.52 * f2), fw - 20, Math.round(fh * 0.52 * f2));
        ctx.fillStyle = "#fff0a6";
        ctx.fillRect(-fw / 2 + 16, -Math.round(fh * 0.3 * flicker), fw - 32, Math.round(fh * 0.3 * flicker));

        // Iron grate bars
        ctx.fillStyle = "#1a1110";
        for (let gx = -fw / 2 + 10; gx < fw / 2 - 6; gx += 12) {
          ctx.fillRect(gx, -fh, 4, fh);
        }

        ctx.restore();
      }
    }

    drawPlatforms(ctx, game) {
      for (const p of game.levelData.platforms) {
        ctx.save();
        if (p.type === "wall") {
          ctx.fillStyle = this.stonePattern || "#241816";
          ctx.fillRect(p.x, p.y, p.w, p.h);
          ctx.strokeStyle = "#4d3629";
          ctx.lineWidth = 2;
          ctx.strokeRect(p.x + 1, p.y + 1, p.w - 2, p.h - 2);
        } else if (p.type === "brass") {
          ctx.fillStyle = "#4d2f14";
          ctx.fillRect(p.x, p.y, p.w, p.h);
          ctx.fillStyle = "#c98c3a";
          ctx.fillRect(p.x, p.y, p.w, 6);
          ctx.fillStyle = "#ffe299";
          ctx.fillRect(p.x + 2, p.y + 1, p.w - 4, 2);
          ctx.fillStyle = "#2b180a";
          ctx.fillRect(p.x, p.y + p.h - 4, p.w, 4);
          // Brass rivets
          ctx.fillStyle = "#ffe6a8";
          for (let rx = p.x + 10; rx < p.x + p.w - 8; rx += 22) {
            ctx.fillRect(rx, p.y + 11, 4, 4);
          }
        } else if (p.type === "iron") {
          ctx.fillStyle = "#2e2b33";
          ctx.fillRect(p.x, p.y, p.w, p.h);
          ctx.fillStyle = "#524c5c";
          ctx.fillRect(p.x, p.y, Math.min(p.w, 6), p.h);
          ctx.fillRect(p.x, p.y, p.w, 4);
          ctx.strokeStyle = "#17141a";
          ctx.lineWidth = 2;
          ctx.strokeRect(p.x, p.y, p.w, p.h);
          // Studs
          ctx.fillStyle = "#8a8096";
          if (p.w > p.h) {
            for (let rx = p.x + 12; rx < p.x + p.w - 8; rx += 24) ctx.fillRect(rx, p.y + 7, 4, 4);
          } else {
            for (let ry = p.y + 12; ry < p.y + p.h - 8; ry += 24) ctx.fillRect(p.x + 10, ry, 4, 4);
          }
        } else if (p.type === "moving") {
          // Track guide rail behind moving platform
          if (p.move) {
            ctx.fillStyle = "rgba(125, 211, 252, 0.22)";
            if (p.move.axis === "x") {
              ctx.fillRect(p.baseX - p.move.range, p.baseY + p.h / 2 - 2, p.w + p.move.range * 2, 4);
            } else {
              ctx.fillRect(p.baseX + p.w / 2 - 2, p.baseY - p.move.range, 4, p.h + p.move.range * 2);
            }
          }
          ctx.fillStyle = "#2a3b52";
          ctx.fillRect(p.x, p.y, p.w, p.h);
          ctx.fillStyle = "#7dd3fc";
          ctx.fillRect(p.x, p.y, p.w, 4);
          ctx.fillStyle = "#d99b44";
          ctx.fillRect(p.x, p.y + p.h - 4, p.w, 4);
          ctx.strokeStyle = "#0f1c2e";
          ctx.lineWidth = 2;
          ctx.strokeRect(p.x, p.y, p.w, p.h);
        } else {
          // Wooden forge plank
          ctx.fillStyle = "#4d2c19";
          ctx.fillRect(p.x, p.y, p.w, p.h);
          ctx.fillStyle = "#7a4a2a";
          ctx.fillRect(p.x, p.y, p.w, 5);
          ctx.fillStyle = "#2e190d";
          ctx.fillRect(p.x, p.y + p.h - 4, p.w, 4);
          ctx.fillStyle = "#3b2011";
          for (let wx = p.x + 28; wx < p.x + p.w - 8; wx += 32) {
            ctx.fillRect(wx, p.y + 4, 2, p.h - 8);
          }
        }
        ctx.restore();
      }
    }

    drawDrafts(ctx, game) {
      const drafts = game.levelData.drafts;
      if (!drafts.length) return;
      const t = game.worldTime;

      for (const d of drafts) {
        const box = game.getDraftRect(d);
        ctx.save();

        // Moving vent nozzle housing on the wall
        ctx.fillStyle = d.phase === "warn" ? "#ff9824" : d.phase === "active" ? "#ff4c2e" : "#4f3a32";
        ctx.strokeStyle = d.phase === "idle" ? "#8a6856" : "#ffe6a8";
        ctx.lineWidth = 2;
        if (d.axis === "horizontal") {
          const nx = d.dir > 0 ? d.originX - 4 : d.originX - 18;
          ctx.fillRect(nx, d.pos - 22, 22, 44);
          ctx.strokeRect(nx, d.pos - 22, 22, 44);
        } else {
          const ny = d.dir > 0 ? d.originY - 4 : d.originY - 18;
          ctx.fillRect(d.pos - 22, ny, 44, 22);
          ctx.strokeRect(d.pos - 22, ny, 44, 22);
        }

        if (d.phase === "warn") {
          // Flashing amber hazard telegraph before activation!
          const blink = 0.25 + 0.3 * Math.abs(Math.sin(t * 16));
          ctx.fillStyle = `rgba(255, 160, 40, ${blink})`;
          ctx.fillRect(box.x, box.y, box.w, box.h);
          ctx.strokeStyle = "rgba(255, 220, 110, 0.9)";
          ctx.lineWidth = 2;
          ctx.setLineDash([10, 8]);
          ctx.strokeRect(box.x + 2, box.y + 2, box.w - 4, box.h - 4);
          ctx.setLineDash([]);

          // Warning "!" pixel badge near nozzle
          ctx.fillStyle = "#1c0e08";
          ctx.fillRect(
            d.axis === "horizontal" ? d.originX + d.dir * 38 - 10 : d.pos - 10,
            d.axis === "horizontal" ? d.pos - 10 : d.originY + d.dir * 38 - 10,
            20, 20
          );
          ctx.fillStyle = "#ffe066";
          ctx.font = "bold 14px monospace";
          ctx.textAlign = "center";
          ctx.fillText(
            "!",
            d.axis === "horizontal" ? d.originX + d.dir * 38 : d.pos,
            d.axis === "horizontal" ? d.pos + 5 : d.originY + d.dir * 38 + 5
          );
        } else if (d.phase === "active") {
          // Roaring active charcoal soot & ember current
          ctx.fillStyle = "rgba(38, 22, 18, 0.78)";
          ctx.fillRect(box.x, box.y, box.w, box.h);

          // Glowing scorched core streaks
          const count = 8;
          for (let i = 0; i < count; i++) {
            const p = ((t * 3.8 + i / count) % 1);
            if (d.axis === "horizontal") {
              const sx = d.dir > 0 ? box.x + p * box.w : box.x + box.w - p * box.w - 28;
              ctx.fillStyle = i % 2 === 0 ? "#ff6b22" : "#ffbd59";
              ctx.fillRect(Math.round(sx), Math.round(box.y + 6 + (i % 3) * 9), 26, 6);
            } else {
              const sy = d.dir > 0 ? box.y + p * box.h : box.y + box.h - p * box.h - 28;
              ctx.fillStyle = i % 2 === 0 ? "#ff6b22" : "#ffbd59";
              ctx.fillRect(Math.round(box.x + 6 + (i % 3) * 9), Math.round(sy), 6, 26);
            }
          }

          ctx.strokeStyle = "rgba(255, 110, 42, 0.85)";
          ctx.lineWidth = 2;
          ctx.strokeRect(box.x, box.y, box.w, box.h);
        }

        ctx.restore();
      }
    }

    drawShards(ctx, game) {
      const t = game.worldTime;
      for (const s of game.levelData.shards) {
        if (s.collected) continue;
        const bob = Math.sin(t * 4 + s.x) * 5;
        ctx.save();
        ctx.translate(Math.round(s.x), Math.round(s.y + bob));
        const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, 26);
        glow.addColorStop(0, "rgba(255, 224, 130, 0.65)");
        glow.addColorStop(0.6, "rgba(125, 211, 252, 0.25)");
        glow.addColorStop(1, "rgba(125, 211, 252, 0)");
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(0, 0, 26, 0, Math.PI * 2);
        ctx.fill();
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(this.sprites.shard, -12, -12, 24, 24);
        ctx.restore();
      }
    }

    drawSmoke(ctx, game) {
      for (const s of game.smoke) {
        const a = clamp(s.life / s.maxLife, 0, 1) * 0.26;
        const sz = Math.round(s.r * 1.4);
        ctx.fillStyle = `rgba(34, 26, 26, ${a})`;
        ctx.fillRect(Math.round(s.x - sz / 2), Math.round(s.y - sz / 2), sz, sz);
      }
    }

    drawGuideArrow(ctx, game) {
      if (game.state !== "playing") return;
      const lvl = game.levelData;
      const target = game.astrolabe.allAligned(lvl.rings)
        ? lvl.ignitionCore
        : lvl.nodes.find((n) => !lvl.rings[n.ringIndex].aligned);
      if (!target) return;

      const bob = Math.sin(game.worldTime * 6) * 5;
      const ax = target.x;
      const ay = target.y - 62 + bob;
      ctx.save();
      ctx.fillStyle = game.astrolabe.allAligned(lvl.rings) ? "#7dd3fc" : "#ffe08a";
      ctx.beginPath();
      ctx.moveTo(ax, ay + 12);
      ctx.lineTo(ax - 8, ay);
      ctx.lineTo(ax + 8, ay);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    drawParticles(ctx, game) {
      for (const p of game.particles) {
        const a = p.ambient ? 0.65 : clamp(p.life / p.maxLife, 0, 1);
        const sz = Math.max(2, Math.round(p.size));
        ctx.globalAlpha = a;
        ctx.fillStyle = p.color;
        ctx.fillRect(Math.round(p.x - sz / 2), Math.round(p.y - sz / 2), sz, sz);
      }
      ctx.globalAlpha = 1;
    }

    drawGravityWaves(ctx, game) {
      for (const w of game.gravityWaves) {
        ctx.save();
        ctx.strokeStyle = `rgba(125, 211, 252, ${w.alpha * 0.85})`;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(w.x, w.y, w.r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = `rgba(255, 216, 120, ${w.alpha * 0.6})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(w.x, w.y, Math.max(4, w.r - 12), 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }

    drawFloatTexts(ctx, game) {
      for (const ft of game.floatTexts) {
        const a = clamp(ft.life / ft.maxLife, 0, 1);
        ctx.save();
        ctx.globalAlpha = a;
        ctx.font = "bold 14px monospace";
        ctx.textAlign = "center";
        ctx.fillStyle = "#120a08";
        ctx.fillText(ft.text, Math.round(ft.x) + 1, Math.round(ft.y) + 1);
        ctx.fillStyle = ft.color;
        ctx.fillText(ft.text, Math.round(ft.x), Math.round(ft.y));
        ctx.restore();
      }
    }

    drawAtmosphereVignette(ctx, game) {
      // Soft dark fantasy vignette framing the Cinder-Hearth workshop
      const vig = ctx.createRadialGradient(WORLD_W / 2, WORLD_H / 2, 340, WORLD_W / 2, WORLD_H / 2, 780);
      vig.addColorStop(0, "rgba(0,0,0,0)");
      vig.addColorStop(1, "rgba(8, 4, 6, 0.55)");
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, WORLD_W, WORLD_H);

      // Subtle next-shift gravity warning rim pulse on action 4/5
      if (game.state === "playing" && game.actionCount === 4) {
        const p = 0.14 + 0.1 * Math.sin(game.worldTime * 8);
        const g = GRAVITY_VECTORS[(game.gravityDir + 1) % 4];
        ctx.fillStyle = `rgba(125, 211, 252, ${p})`;
        if (g.gy === 1) ctx.fillRect(ARENA.left, ARENA.bottom - 10, ARENA.right - ARENA.left, 10);
        if (g.gy === -1) ctx.fillRect(ARENA.left, ARENA.top, ARENA.right - ARENA.left, 10);
        if (g.gx === -1) ctx.fillRect(ARENA.left, ARENA.top, 10, ARENA.bottom - ARENA.top);
        if (g.gx === 1) ctx.fillRect(ARENA.right - 10, ARENA.top, 10, ARENA.bottom - ARENA.top);
      }
    }
  }

  global.EA_RENDERER = Renderer;
})(window);
